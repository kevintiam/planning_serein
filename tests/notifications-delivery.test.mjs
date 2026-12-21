/**
 * Envoi des notifications de publication (AD-3, AD-4, AD-5, AD-8) avec un faux service push : réservation,
 * réponses du service push, échéance, audience au moment de l'envoi, passage périodique GET
 * /api/cron/notifications (secret, idempotence, purge) et absence de clés. Vraies routes et vraies requêtes
 * Prisma sur un PostgreSQL embarqué (PGlite). L'inscription et l'import de web-push sont dans
 * notifications-publication.test.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { planningDb, call } from './helpers/planning-db.mjs';
import {
  subscribe,
  useVapidKeys,
  fakePushService,
  captureErrors,
  callCron,
} from './helpers/push-service.mjs';

const SECRET = 'secret-de-test-du-passage-periodique';
const DAY = 24 * 60 * 60 * 1000;

test('Envoi des notifications : réponses du service push, relance, échéance, passage périodique', async (t) => {
  const errors = captureErrors(t);
  const db = await planningDb();
  const sender = await import('../src/lib/push/sender.js');
  try {
    const { prisma, team } = db;
    const { GET } = await import('../src/app/api/cron/notifications/route.js');
    const cron = (authorization) => callCron(GET, authorization);
    const vapid = useVapidKeys();
    process.env.CRON_SECRET = SECRET;
    const bearer = `Bearer ${SECRET}`;
    let push;
    // Chaque étape part d'une file vide et d'un faux service push neuf.
    t.beforeEach(async () => {
      await prisma.notificationJob.deleteMany();
      push = fakePushService();
      sender.setTransport({ send: push.send });
    });
    const delivery = (endpoint) => prisma.notificationDelivery.findFirst({ where: { endpoint } });
    const subscription = (endpoint) => prisma.pushSubscription.findUnique({ where: { endpoint } });

    /** Équipe neuve dont le participant a `devices` appareils abonnés, puis publication du mois. */
    async function published(devices = 1) {
      const crew = await team();
      const endpoints = [];
      for (let i = 0; i < devices; i++) endpoints.push(await subscribe(prisma, crew.participant));
      const response = await call(db.publish, crew.admin.token, {
        method: 'POST',
        body: { month: '2099-11' },
      });
      assert.equal(response.status, 200);
      const job = await prisma.notificationJob.findFirst({ where: { team_id: crew.id } });
      return { crew, job, endpoints };
    }

    await t.test(
      'Envoi réussi (201) : envoyee, sent_at et last_success_at ; contenu, clés et TTL',
      async () => {
        const { job, endpoints } = await published();
        const before = Date.now();
        assert.deepEqual(await sender.deliverJob(job.id), { sent: 1, retried: 0, abandoned: 0 });
        const [sent] = push.calls;
        assert.equal(sent.endpoint, endpoints[0]);
        // Contenu exact, rien d'autre (C5), dans l'ordre { type, title, body, url, tag }.
        assert.equal(sent.payload, JSON.stringify(job.payload, ['type', 'title', 'body', 'url', 'tag']));
        assert.deepEqual(Object.keys(JSON.parse(sent.payload)), ['type', 'title', 'body', 'url', 'tag']);
        assert.deepEqual(sent.options.vapidDetails, vapid);
        assert.equal(sent.options.timeout, 10_000);
        // TTL : secondes restantes jusqu'à l'échéance (72 h).
        const ttl = Math.floor((job.expire_at.getTime() - before) / 1000);
        assert.ok(sent.options.TTL <= ttl && sent.options.TTL > ttl - 60, String(sent.options.TTL));
        const row = await delivery(endpoints[0]);
        assert.equal(row.statut, 'envoyee');
        assert.equal(row.attempts, 1);
        assert.equal(row.last_status_code, 201);
        assert.equal(row.reserved_until, null);
        assert.ok(row.sent_at.getTime() >= before - 1000);
        assert.ok((await subscription(endpoints[0])).last_success_at.getTime() >= before - 1000);
        // Rejoué : rien ne repart.
        assert.deepEqual(await sender.deliverJob(job.id), { sent: 0, retried: 0, abandoned: 0 });
        assert.equal(push.calls.length, 1);
      },
    );

    await t.test('Abonnement disparu (404, 410) : abandonnee, abonnement supprimé', async () => {
      const { job, endpoints } = await published(2);
      push.script.set(endpoints[0], [404]);
      push.script.set(endpoints[1], [410]);
      assert.deepEqual(await sender.deliverJob(job.id), { sent: 0, retried: 0, abandoned: 2 });
      const rows = await prisma.notificationDelivery.findMany({
        where: { job_id: job.id },
        orderBy: { last_status_code: 'asc' },
      });
      assert.deepEqual(
        rows.map((row) => [row.statut, row.last_status_code, row.endpoint]),
        [
          ['abandonnee', 404, null],
          ['abandonnee', 410, null],
        ],
      );
      assert.ok(rows.every((row) => row.abandoned_at));
      for (const endpoint of endpoints) assert.equal(await subscription(endpoint), null);
    });

    await t.test('Échec temporaire (429, 5xx, réseau, délai) : relancé au passage suivant', async () => {
      sender.setTransport({ send: push.send, timeoutMs: 50 });
      const { job, endpoints } = await published(5);
      const failures = [429, 500, 503, 'reseau', 'silence'];
      endpoints.forEach((endpoint, i) => push.script.set(endpoint, [failures[i]]));
      assert.deepEqual(await sender.deliverJob(job.id), { sent: 0, retried: 5, abandoned: 0 });
      const codes = await Promise.all(
        endpoints.map(async (endpoint) => (await delivery(endpoint)).last_status_code),
      );
      assert.deepEqual(codes, [429, 500, 503, null, null]);
      for (const endpoint of endpoints) {
        const row = await delivery(endpoint);
        assert.equal(row.statut, 'echec_temporaire');
        assert.ok(
          row.reserved_until > new Date(),
          'le bail reste posé : pas de nouvel essai dans ce passage',
        );
      }
      // Bail encore posé : un passage immédiat ne renvoie rien (aucun doublon dans la foulée).
      assert.deepEqual((await cron(bearer)).data, { sent: 0, retried: 0, abandoned: 0, remaining: 5 });
      // Passage suivant (bail échu) : cron-job.org, bon secret → renvoyées.
      await prisma.notificationDelivery.updateMany({ data: { reserved_until: new Date(Date.now() - 1000) } });
      const next = await cron(bearer);
      assert.deepEqual(next, {
        status: 200,
        data: { sent: 5, retried: 0, abandoned: 0, remaining: 0 },
        cache: 'no-store',
      });
      for (const endpoint of endpoints) {
        assert.equal(push.sentTo(endpoint), 2);
        assert.equal((await delivery(endpoint)).attempts, 2);
      }
    });

    await t.test('Échec définitif (400, 403, 413) : abandonnee, abonnement conservé', async () => {
      const { job, endpoints } = await published(3);
      endpoints.forEach((endpoint, i) => push.script.set(endpoint, [[400, 403, 413][i]]));
      assert.deepEqual(await sender.deliverJob(job.id), { sent: 0, retried: 0, abandoned: 3 });
      for (const [i, endpoint] of endpoints.entries()) {
        const row = await delivery(endpoint);
        assert.equal(row.statut, 'abandonnee');
        assert.equal(row.last_status_code, [400, 403, 413][i]);
        assert.ok(await subscription(endpoint));
      }
      // Terminée : le passage périodique ne la reprend pas.
      assert.deepEqual((await cron(bearer)).data, { sent: 0, retried: 0, abandoned: 0, remaining: 0 });
      assert.equal(push.calls.length, 3);
    });

    await t.test('Échéance passée : abandonnee sans envoi, même après un échec temporaire', async () => {
      const { crew, job, endpoints } = await published();
      push.script.set(endpoints[0], [503]);
      await sender.deliverJob(job.id);
      assert.equal((await delivery(endpoints[0])).statut, 'echec_temporaire');
      // Une seconde livraison, jamais tentée ; bail échu pour la première, puis l'échéance passe.
      const fresh = await subscribe(prisma, crew.participant);
      await prisma.notificationDelivery.create({ data: { job_id: job.id, endpoint: fresh } });
      await prisma.notificationDelivery.updateMany({ data: { reserved_until: new Date(Date.now() - 1000) } });
      await prisma.notificationJob.update({
        where: { id: job.id },
        data: { expire_at: new Date(Date.now() - 1000) },
      });
      assert.deepEqual((await cron(bearer)).data, { sent: 0, retried: 0, abandoned: 2, remaining: 0 });
      assert.equal(push.calls.length, 1);
      for (const [endpoint, attempts] of [
        [endpoints[0], 1],
        [fresh, 0],
      ]) {
        const row = await delivery(endpoint);
        assert.deepEqual([row.statut, row.attempts], ['abandonnee', attempts]);
        assert.ok(row.abandoned_at);
      }
    });

    await t.test(
      'Déconnexion entre-temps : abonnement supprimé ou passé à un autre compte → sans envoi',
      async () => {
        const { crew, job, endpoints } = await published(3);
        const other = await team();
        // Déconnexion (ligne supprimée), puis rattachement à l'auteur et à un compte d'une autre équipe.
        await prisma.pushSubscription.delete({ where: { endpoint: endpoints[0] } });
        await prisma.pushSubscription.update({
          where: { endpoint: endpoints[1] },
          data: { user_id: crew.admin.id },
        });
        await prisma.pushSubscription.update({
          where: { endpoint: endpoints[2] },
          data: { user_id: other.participant.id },
        });
        assert.deepEqual(await sender.deliverJob(job.id), { sent: 0, retried: 0, abandoned: 3 });
        assert.equal(push.calls.length, 0);
        const rows = await prisma.notificationDelivery.findMany({ where: { job_id: job.id } });
        assert.ok(rows.every((row) => row.statut === 'abandonnee'));
      },
    );

    await t.test('Passages simultanés : chaque livraison envoyée une seule fois', async () => {
      push = fakePushService({ delayMs: 5 });
      sender.setTransport({ send: push.send });
      const { job, endpoints } = await published(23);
      const deadline = Date.now() + 20_000;
      const results = await Promise.all([
        sender.deliverPending(deadline),
        sender.deliverPending(deadline),
        sender.deliverJob(job.id),
      ]);
      assert.equal(
        results.reduce((total, result) => total + result.sent, 0),
        23,
      );
      for (const endpoint of endpoints) assert.equal(push.sentTo(endpoint), 1);
      assert.equal(await prisma.notificationDelivery.count({ where: { statut: 'envoyee' } }), 23);
    });

    await t.test(
      'Passage non autorisé : 503 sans CRON_SECRET, 401 sans secret ou faux ; rien n’est fait',
      async () => {
        const { endpoints } = await published();
        delete process.env.CRON_SECRET;
        for (const authorization of [undefined, bearer]) {
          const refused = await cron(authorization);
          assert.deepEqual([refused.status, refused.cache], [503, 'no-store']);
        }
        process.env.CRON_SECRET = SECRET;
        const wrong = [
          undefined,
          '',
          SECRET,
          `Bearer ${SECRET}x`,
          `bearer ${SECRET}`,
          `Bearer  ${SECRET}`,
          'Bearer faux',
        ];
        for (const authorization of wrong) {
          assert.deepEqual(await cron(authorization), {
            status: 401,
            data: { error: 'Accès refusé.' },
            cache: 'no-store',
          });
        }
        const untouched = await delivery(endpoints[0]);
        assert.deepEqual([untouched.statut, untouched.attempts, push.calls.length], ['en_attente', 0, 0]);
        // Bon secret : la livraison jamais tentée part ; un second appel ne double rien.
        assert.deepEqual((await cron(bearer)).data, { sent: 1, retried: 0, abandoned: 0, remaining: 0 });
        assert.deepEqual((await cron(bearer)).data, { sent: 0, retried: 0, abandoned: 0, remaining: 0 });
        assert.equal(push.calls.length, 1);
      },
    );

    await t.test('Sans clés VAPID : aucun envoi, livraisons en attente', async () => {
      const { job, endpoints } = await published();
      for (const name of ['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT']) {
        const saved = process.env[name];
        delete process.env[name];
        assert.deepEqual(await sender.deliverJob(job.id), { sent: 0, retried: 0, abandoned: 0 }, name);
        assert.deepEqual((await cron(bearer)).data, { sent: 0, retried: 0, abandoned: 0, remaining: 1 });
        process.env[name] = saved;
      }
      const row = await delivery(endpoints[0]);
      assert.deepEqual([row.statut, row.attempts, push.calls.length], ['en_attente', 0, 0]);
    });

    await t.test('Purge : envois échus depuis plus de 30 jours supprimés avec leurs livraisons', async () => {
      const old = await published();
      const recent = await published();
      await prisma.notificationJob.update({
        where: { id: old.job.id },
        data: { expire_at: new Date(Date.now() - 31 * DAY) },
      });
      await prisma.notificationJob.update({
        where: { id: recent.job.id },
        data: { expire_at: new Date(Date.now() - 29 * DAY) },
      });
      assert.deepEqual((await cron(bearer)).data, { sent: 0, retried: 0, abandoned: 2, remaining: 0 });
      assert.equal(await prisma.notificationJob.findUnique({ where: { id: old.job.id } }), null);
      assert.equal(await prisma.notificationDelivery.count({ where: { job_id: old.job.id } }), 0);
      assert.ok(await prisma.notificationJob.findUnique({ where: { id: recent.job.id } }));
      assert.equal(push.calls.length, 0);
    });

    // Journaux : jamais d'endpoint ni de clé d'abonnement.
    assert.ok(
      errors.every((line) => !/https:\/\/|p256dh|auth/.test(line)),
      errors.join('\n'),
    );
  } finally {
    sender.setTransport();
    await db.close();
  }
});
