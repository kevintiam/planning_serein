/**
 * Rappel du 27 (R12, C10) et alerte de conflit (R14, C5) : fenêtre à l'heure d'Ottawa, audience, clés, contenu.
 * Vraies routes et vraies requêtes sur un PostgreSQL embarqué (PGlite) ; le service push est simulé.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dueReminder } from '../src/domain/reminder.js';
import { planningDb, call, slot } from './helpers/planning-db.mjs';
import {
  subscribe,
  useVapidKeys,
  fakePushService,
  captureErrors,
  callCron,
} from './helpers/push-service.mjs';

const MONTH = '2099-11';

test('Fenêtre du rappel : du 27 à 9 h au 28 à 9 h, heure d’Ottawa, été comme hiver', () => {
  const due = (instant) => dueReminder(new Date(instant));
  // Été (UTC−4).
  assert.equal(due('2027-07-27T12:59:59Z'), null);
  assert.deepEqual(due('2027-07-27T13:00:00Z'), {
    month: '2027-08',
    expireAt: new Date('2027-07-28T13:00:00Z'),
  });
  assert.ok(due('2027-07-28T12:59:59Z'));
  assert.equal(due('2027-07-28T13:00:00Z'), null);
  // Hiver (UTC−5), et passage à l'année suivante.
  assert.equal(due('2027-12-27T13:59:59Z'), null);
  assert.deepEqual(due('2027-12-27T14:00:00Z'), {
    month: '2028-01',
    expireAt: new Date('2027-12-28T14:00:00Z'),
  });
  // Même échéance à chaque tentative (D5) ; rien les autres jours ; mois de 28 jours.
  assert.deepEqual(due('2027-12-28T02:00:00Z').expireAt, new Date('2027-12-28T14:00:00Z'));
  assert.equal(due('2027-12-15T15:00:00Z'), null);
  assert.equal(due('2027-02-28T13:00:00Z').month, '2027-03');
  assert.equal(due('2027-03-01T14:00:00Z'), null);
});

test('Tâche Vercel de secours : le 27, dans la fenêtre en été comme en hiver', async () => {
  const { crons } = JSON.parse(await readFile('vercel.json', 'utf8'));
  assert.deepEqual(crons, [{ path: '/api/cron/notifications', schedule: '0 14 27 * *' }]);
  for (const month of ['2027-01', '2027-07']) assert.ok(dueReminder(new Date(`${month}-27T14:00:00Z`)));
});

test('Rappel et alerte de conflit', async (t) => {
  const errors = captureErrors(t);
  const db = await planningDb();
  const sender = await import('../src/lib/push/sender.js');
  try {
    const { prisma } = db;
    const { enqueueDueReminders } = await import('../src/lib/push/jobs.js');
    const { GET } = await import('../src/app/api/cron/notifications/route.js');
    useVapidKeys();
    process.env.CRON_SECRET = 'secret-de-test';
    const push = fakePushService();
    sender.setTransport({ send: push.send });
    const jobs = (teamId, type) =>
      prisma.notificationJob.findMany({
        where: { team_id: teamId, type },
        include: { deliveries: true },
        orderBy: { created_at: 'asc' },
      });
    const endpoints = (job) => job.deliveries.map((row) => row.endpoint).sort();

    await t.test('Rappel : tous les participants abonnés, pas l’administrateur, une seule fois', async () => {
      const [a, b] = [await db.team(), await db.team()];
      const phones = [await subscribe(prisma, a.participant), await subscribe(prisma, a.participant)];
      await subscribe(prisma, a.admin);
      const other = await subscribe(prisma, b.participant);
      assert.equal(await enqueueDueReminders(new Date('2099-10-26T15:00:00Z')), 0);
      const at = new Date('2099-10-27T13:00:05Z');
      // La déclaration de novembre 2099 est déjà validée : le rappel part quand même (R12).
      assert.equal(await enqueueDueReminders(at), 2);
      assert.equal(await enqueueDueReminders(new Date('2099-10-27T14:00:00Z')), 0);
      const [job] = await jobs(a.id, 'rappel');
      assert.deepEqual(endpoints(job), phones.sort());
      assert.deepEqual(endpoints((await jobs(b.id, 'rappel'))[0]), [other]);
      assert.equal(job.audience, 'participants');
      assert.deepEqual(job.expire_at, new Date('2099-10-28T13:00:00Z'));
      assert.deepEqual(job.payload, {
        type: 'rappel',
        title: 'Planning Serein',
        body: 'Déclarez vos indisponibilités de novembre 2099',
        url: '/participant/disponibilites/2099-11',
        tag: 'rappel:2099-11',
      });
      assert.deepEqual(await sender.deliverJob(job.id), { sent: 2, retried: 0, abandoned: 0 });
    });

    await t.test(
      'Passage périodique le 27 : le rappel est inscrit et envoyé dans le même appel',
      async (t) => {
        const crew = await db.team();
        const phone = await subscribe(prisma, crew.participant);
        await prisma.session.updateMany({ data: { expires_at: new Date('2100-01-01T00:00:00Z') } });
        t.mock.timers.enable({ apis: ['Date'], now: new Date('2099-08-27T13:00:10Z') });
        const cron = () => callCron(GET, 'Bearer secret-de-test');
        assert.equal((await cron()).status, 200);
        assert.equal(push.sentTo(phone), 1);
        assert.equal((await cron()).data.sent, 0);
        assert.equal(push.sentTo(phone), 1);
        assert.equal(JSON.parse(push.calls.at(-1).payload).url, '/participant/disponibilites/2099-09');
      },
    );

    await t.test(
      'Conflit : une alerte par jour nouvellement en conflit, à l’administrateur seul',
      async () => {
        const crew = await db.team();
        const { admin, participant } = crew;
        const desk = await subscribe(prisma, admin);
        await subscribe(prisma, participant);
        const assign = async (day) =>
          (await call(db.tasks.POST, admin.token, { method: 'POST', body: slot(participant.id, { day }) }))
            .data.id;
        const publish = async () =>
          (await call(db.publish, admin.token, { method: 'POST', body: { month: MONTH } })).status;
        const declare = async (days, confirm = true) => {
          const body = { month: MONTH, days, confirm };
          const result = await call(db.declarations, participant.token, { method: 'PUT', body });
          assert.equal(result.status, 200);
          return result.data;
        };
        const alerts = () => jobs(crew.id, 'conflit');
        const first = await assign('2099-11-09');

        // Mois jamais publié : conflit signalé au participant, aucune alerte.
        assert.deepEqual(await declare(['2099-11-09']), { saved: true, conflict: true });
        assert.equal((await alerts()).length, 0);
        await declare([]);
        await assign('2099-11-12');
        assert.equal(await publish(), 200);

        // Jour sans tâche : rien. Jour d'une tâche publiée : une alerte.
        await declare(['2099-11-20']);
        assert.equal((await alerts()).length, 0);
        assert.deepEqual(await declare(['2099-11-09', '2099-11-20']), { saved: true, conflict: true });
        const [alert] = await alerts();
        assert.deepEqual(endpoints(alert), [desk]);
        assert.equal(alert.audience, 'administrateur');
        assert.deepEqual(alert.payload, {
          type: 'conflit',
          title: 'Planning Serein',
          body: 'Conflit dans le planning : participant, lundi 9 novembre 2099',
          url: '/admin/planning/2099-11',
          tag: `conflit:${participant.id}:2099-11-09`,
        });
        assert.deepEqual(await sender.deliverJob(alert.id), { sent: 1, retried: 0, abandoned: 0 });

        // Conflit déjà connu : silence. Second jour : une seule alerte de plus.
        await declare(['2099-11-09', '2099-11-21']);
        assert.equal((await alerts()).length, 1);
        await declare(['2099-11-09', '2099-11-12']);
        assert.deepEqual(
          (await alerts()).map((job) => job.payload.tag.slice(-10)),
          ['2099-11-09', '2099-11-12'],
        );
        // Défait puis refait sur la même version : pas de seconde alerte.
        await declare([]);
        await declare(['2099-11-09']);
        assert.equal((await alerts()).length, 2);

        // Nouvelle version : tâche du 9 retirée, tâche du 16 ajoutée après la publication.
        await call(db.tasks.DELETE, admin.token, { method: 'DELETE', body: { id: first } });
        assert.equal(await publish(), 200);
        await assign('2099-11-16');
        assert.equal((await declare(['2099-11-16'])).conflict, true);
        assert.equal((await alerts()).length, 2, 'tâche jamais publiée : aucune alerte');
        await declare(['2099-11-12']);
        assert.equal((await alerts()).length, 3, 'même jour, nouvelle version : alerte');
        // Aucun envoi « publication » n'est né d'un conflit (C2) : deux publications, deux envois.
        assert.equal((await jobs(crew.id, 'publication')).length, 2);
      },
    );

    await t.test('Tâche publiée déjà retirée du brouillon : pas d’alerte sans tâche à montrer', async () => {
      const { id, admin, participant } = await db.team();
      await subscribe(prisma, admin);
      const task = await call(db.tasks.POST, admin.token, { method: 'POST', body: slot(participant.id) });
      await call(db.publish, admin.token, { method: 'POST', body: { month: MONTH } });
      await call(db.tasks.DELETE, admin.token, { method: 'DELETE', body: { id: task.data.id } });
      const body = { month: MONTH, days: ['2099-11-09'], confirm: true };
      const declared = await call(db.declarations, participant.token, { method: 'PUT', body });
      assert.equal(declared.data.conflict, false);
      assert.equal((await jobs(id, 'conflit')).length, 0);
    });
    assert.ok(errors.every((line) => !line.includes('https://')));
  } finally {
    sender.setTransport();
    await db.close();
  }
});
