/**
 * Limite de tentatives (lib/auth.js › isRateLimited) sur un PostgreSQL embarqué (PGlite).
 * Des requêtes simultanées ne doivent jamais laisser passer plus que le maximum autorisé.
 * Lancer avec : npm test
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { sha256 } from '../src/lib/crypto.js';

test('Limite de tentatives : atomique même avec des requêtes simultanées', async () => {
  const pg = new PGlite();
  const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1', maxConnections: 5 });
  let prisma;
  try {
    await pg.exec(await readFile('prisma/migrations/20261108000000_init/migration.sql', 'utf8'));
    await server.start();
    process.env.DATABASE_URL = `postgresql://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`;
    // Plusieurs connexions reçoivent les appels simultanés ; PGlite sérialise leur exécution.
    process.env.DATABASE_POOL_MAX = '5';

    // Import après la configuration : lib/prisma.js lit DATABASE_URL au chargement.
    ({ prisma } = await import('../src/lib/prisma.js'));
    const { isRateLimited } = await import('../src/lib/auth.js');
    const counter = (key) => prisma.rateLimit.findUnique({ where: { key: sha256(key) } });

    // 30 tentatives simultanées pour une limite de 10 : exactement 10 passent, 30 sont comptées.
    const key = 'login:course@test.ca';
    const results = await Promise.all(Array.from({ length: 30 }, () => isRateLimited(key, 10)));
    assert.equal(results.filter((limited) => !limited).length, 10);
    assert.equal((await counter(key)).attempts, 30);

    // Fenêtre de 15 minutes écoulée : le compteur repart de 1.
    await prisma.rateLimit.update({
      where: { key: sha256(key) },
      data: { reset_at: new Date(Date.now() - 1000) },
    });
    assert.equal(await isRateLimited(key, 10), false);
    assert.equal((await counter(key)).attempts, 1);

    // Chaque clé a son propre compteur.
    assert.equal(await isRateLimited('login:autre@test.ca', 1), false);
    assert.equal(await isRateLimited('login:autre@test.ca', 1), true);
  } finally {
    if (prisma) await prisma.$disconnect();
    await server.stop();
    await pg.close();
  }
});

test('Adresse IP du client : x-real-ip, sinon la dernière valeur de x-forwarded-for', async () => {
  // Import dynamique, comme ci-dessus : lib/auth.js charge lib/prisma.js (aucune connexion ici).
  const { clientIp } = await import('../src/lib/auth.js');
  const ipOf = (headers) => clientIp(new Request('http://localhost/', { headers }));
  assert.equal(ipOf({ 'x-real-ip': '198.51.100.1', 'x-forwarded-for': '203.0.113.9' }), '198.51.100.1');
  // Les premières valeurs peuvent venir du client : seule la dernière, ajoutée par le proxy, compte.
  assert.equal(ipOf({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9' }), '203.0.113.9');
  assert.equal(ipOf({}), null);
});
