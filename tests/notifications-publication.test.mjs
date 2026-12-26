/**
 * Notification de chaque publication, côté inscription (AD-5, AD-6, AD-8) : vraie route POST /api/publish
 * et vraies requêtes Prisma sur un PostgreSQL embarqué (PGlite). Une étape par ligne « publication » de la
 * matrice du plan, la reprise des mois déjà publiés par la migration, et l'import de web-push 4.0.0.
 * L'envoi (faux service push, passage périodique) est dans notifications-delivery.test.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import * as webpush from 'web-push';
import { planningDb, call, slot } from './helpers/planning-db.mjs';
import {
  browserSubscription,
  subscribe,
  useVapidKeys,
  fakePushService,
  captureErrors,
} from './helpers/push-service.mjs';

const MONTH = '2099-11';
const HOURS_72 = 72 * 60 * 60 * 1000;
const content = (body) => ({
  type: 'publication',
  title: 'Planning Serein',
  body,
  url: '/participant/planning/2099-11',
  tag: 'publication:2099-11',
});

test('Publication : un envoi par publication, auteur exclu, libellé « publié » ou « mis à jour »', async (t) => {
  const errors = captureErrors(t);
  const db = await planningDb();
  try {
    const { prisma, team } = db;
    const { deliverJob, setTransport } = await import('../src/lib/push/sender.js');
    const publish = (who) => call(db.publish, who.token, { method: 'POST', body: { month: MONTH } });
    const jobs = (teamId) =>
      prisma.notificationJob.findMany({
        where: { team_id: teamId, type: 'publication' },
        orderBy: { created_at: 'asc' },
      });
    const deliveries = (jobId) => prisma.notificationDelivery.findMany({ where: { job_id: jobId } });
    const schedule = (teamId) =>
      prisma.schedule.findUnique({ where: { team_id_month: { team_id: teamId, month: MONTH } } });

    // Équipe : l'auteur A (administrateur), le participant P et un second administrateur A2.
    const crew = await team();
    const { admin: A, participant: P } = crew;
    const { createSession } = await import('../src/lib/auth.js');
    const second = await prisma.user.create({
      data: {
        team_id: crew.id,
        name: 'A2',
        email: `${randomUUID()}@example.test`,
        password_hash: 'x',
        role: 'admin',
      },
    });
    const A2 = { ...second, token: await createSession(second.id) };
    const other = await team();
    const devices = {
      P: await subscribe(prisma, P),
      A2: await subscribe(prisma, A2, 'web.push.apple.com'),
      A: [await subscribe(prisma, A), await subscribe(prisma, A, 'updates.push.services.mozilla.com')],
      other: [await subscribe(prisma, other.participant), await subscribe(prisma, other.admin)],
    };

    await t.test(
      'Première publication : P et A2 visés, pas l’auteur ni l’autre équipe ; « est publié »',
      async () => {
        assert.deepEqual(await publish(A), { status: 200, data: { published: true } });
        const [job] = await jobs(crew.id);
        const { published_at, first_published_at } = await schedule(crew.id);
        assert.deepEqual(first_published_at, published_at);
        assert.equal(job.cle, `publication:${crew.id}:${MONTH}:${published_at.toISOString()}`);
        assert.equal(job.type, 'publication');
        assert.equal(job.audience, 'tous_sauf_auteur');
        assert.equal(job.author_id, A.id);
        assert.deepEqual(job.payload, content('Le planning de novembre 2099 est publié'));
        assert.equal(job.expire_at.getTime() - published_at.getTime(), HOURS_72);
        const rows = await deliveries(job.id);
        assert.deepEqual(rows.map((row) => row.endpoint).sort(), [devices.P, devices.A2].sort());
        for (const row of rows) {
          assert.equal(row.statut, 'en_attente');
          assert.equal(row.attempts, 0);
          assert.equal(row.reserved_until, null);
        }
        // Hors contexte de requête, after() est indisponible : une ligne de journal, rien n'est parti.
        assert.ok(errors.some((line) => line.startsWith('Envoi immédiat indisponible')));
        assert.equal(await prisma.notificationJob.count({ where: { team_id: other.id } }), 0);
      },
    );

    await t.test('Abonnement activé après la publication : aucune livraison pour lui', async () => {
      const late = await subscribe(prisma, P, 'wns2-par02p.notify.windows.com');
      assert.equal(await prisma.notificationDelivery.count({ where: { endpoint: late } }), 0);
      await prisma.pushSubscription.delete({ where: { endpoint: late } });
    });

    await t.test('Republication d’un mois déjà publié : réponse inchangée, aucun envoi', async () => {
      const before = await schedule(crew.id);
      assert.deepEqual(await publish(A), { status: 200, data: { published: true } });
      assert.equal((await jobs(crew.id)).length, 1);
      assert.deepEqual((await schedule(crew.id)).first_published_at, before.first_published_at);
    });

    await t.test(
      'Mise à jour : brouillon puis republication → nouvel envoi « a été mis à jour »',
      async () => {
        const { first_published_at } = await schedule(crew.id);
        // Une tâche ajoutée remet le mois en brouillon (markDraft) : ni envoi, ni première date effacée.
        const task = await call(db.tasks.POST, A.token, { method: 'POST', body: slot(P.id) });
        assert.equal(task.status, 201);
        const draft = await schedule(crew.id);
        assert.equal(draft.published_at, null);
        assert.deepEqual(draft.first_published_at, first_published_at);
        assert.equal((await jobs(crew.id)).length, 1);

        // Republié par A2 : l'auteur exclu est A2 cette fois, A reçoit sur ses deux appareils.
        assert.deepEqual(await publish(A2), { status: 200, data: { published: true } });
        const [first, update] = await jobs(crew.id);
        const { published_at } = await schedule(crew.id);
        assert.notEqual(update.cle, first.cle);
        assert.equal(update.cle, `publication:${crew.id}:${MONTH}:${published_at.toISOString()}`);
        assert.equal(update.author_id, A2.id);
        assert.deepEqual(update.payload, content('Le planning de novembre 2099 a été mis à jour'));
        assert.deepEqual((await schedule(crew.id)).first_published_at, first_published_at);
        const endpoints = (await deliveries(update.id)).map((row) => row.endpoint).sort();
        assert.deepEqual(endpoints, [devices.P, ...devices.A].sort());
      },
    );

    await t.test('Conflit : publication refusée (409), aucun envoi', async () => {
      // P se déclare absent le jour de sa tâche : conflit, brouillon : aucun envoi « publication » (l'alerte de
      // conflit est testée dans notifications-reminder-conflict.test.mjs).
      const declared = await call(db.declarations, P.token, {
        method: 'PUT',
        body: { month: MONTH, days: ['2099-11-09'], confirm: true },
      });
      assert.equal(declared.data.conflict, true);
      assert.equal((await publish(A)).status, 409);
      assert.equal((await jobs(crew.id)).length, 2);
    });

    await t.test('Aucun abonné : envoi créé sans livraison, rien ne part', async () => {
      const quiet = await team();
      assert.equal((await publish(quiet.admin)).status, 200);
      const [job] = await jobs(quiet.id);
      assert.equal((await deliveries(job.id)).length, 0);
      useVapidKeys();
      const push = fakePushService();
      setTransport({ send: push.send });
      assert.deepEqual(await deliverJob(job.id), { sent: 0, retried: 0, abandoned: 0 });
      assert.equal(push.calls.length, 0);
      setTransport();
    });

    await t.test('Autre équipe : sa publication ne vise que ses propres membres', async () => {
      assert.equal((await publish(other.admin)).status, 200);
      const [job] = await jobs(other.id);
      const endpoints = (await deliveries(job.id)).map((row) => row.endpoint);
      assert.deepEqual(endpoints, [devices.other[0]]);
    });

    // Aucun journal ne contient d'endpoint.
    assert.ok(errors.every((line) => !line.includes('https://')));
  } finally {
    await db.close();
  }
});

test('Texte : « d’ » devant un mois à voyelle, « de » sinon', async () => {
  const { publicationPayload } = await import('../src/lib/push/jobs.js');
  assert.equal(publicationPayload('2027-04', true).body, 'Le planning d’avril 2027 est publié');
  assert.equal(publicationPayload('2027-08', false).body, 'Le planning d’août 2027 a été mis à jour');
  assert.equal(publicationPayload('2027-10', true).body, 'Le planning d’octobre 2027 est publié');
  assert.equal(publicationPayload('2027-03', false).body, 'Le planning de mars 2027 a été mis à jour');
});

test('Migration : first_published_at reprend published_at des mois déjà publiés', async () => {
  const pg = new PGlite();
  try {
    const names = (await readdir('prisma/migrations', { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    // Retrouvée par son nom : les migrations suivantes du dossier ne changent rien à ce test.
    const target = names.indexOf('20261221000000_envois_notifications');
    assert.ok(target >= 0);
    const apply = async (name) => pg.exec(await readFile(`prisma/migrations/${name}/migration.sql`, 'utf8'));
    for (const name of names.slice(0, target)) await apply(name);
    const team = randomUUID();
    await pg.query(`INSERT INTO teams (id, name, invite_hash) VALUES ($1, 'Équipe', repeat('a', 64))`, [
      team,
    ]);
    await pg.query(
      `INSERT INTO schedules (team_id, month, published_at) VALUES
       ($1, '2026-10', '2026-09-28T14:00:00Z'), ($1, '2026-11', NULL)`,
      [team],
    );
    await apply(names[target]);
    const { rows } = await pg.query(
      'SELECT month, published_at, first_published_at FROM schedules ORDER BY month',
    );
    assert.deepEqual(rows[0].first_published_at, rows[0].published_at);
    assert.equal(rows[1].first_published_at, null);
  } finally {
    await pg.close();
  }
});

test('web-push 4.0.0 : import par espace de noms, requête chiffrée et signée avec nos options', async () => {
  const manifest = JSON.parse(await readFile('node_modules/web-push/package.json', 'utf8'));
  const project = JSON.parse(await readFile('package.json', 'utf8'));
  assert.equal(manifest.version, '4.0.0');
  assert.equal(project.dependencies['web-push'], '4.0.0');
  const { pushOptions } = await import('../src/lib/push/sender.js');
  const vapid = useVapidKeys();
  const subscription = browserSubscription('web.push.apple.com');
  const payload = JSON.stringify({
    type: 'publication',
    title: 'Planning Serein',
    body: 'x',
    url: '/',
    tag: 't',
  });
  // Aucune requête réseau : web-push prépare la requête (chiffrement aes128gcm, en-tête VAPID).
  const request = webpush.generateRequestDetails(subscription, payload, pushOptions(vapid, 3600));
  assert.equal(request.endpoint, subscription.endpoint);
  assert.equal(request.headers.TTL, 3600);
  assert.equal(request.headers['Content-Encoding'], 'aes128gcm');
  assert.match(request.headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
  assert.equal(request.timeout, 10_000);
  assert.ok(Buffer.isBuffer(request.body) && request.body.length > payload.length);
});
