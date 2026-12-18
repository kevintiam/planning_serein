/** Vérifie Prisma Migrate sur une base jetable ; ne touche jamais à votre Neon. */
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
// PostgreSQL en mémoire (PGlite), exposé sur une socket locale pour Prisma.
const pg = new PGlite();
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1', maxConnections: 5 });
/** Lance une commande Prisma CLI contre l’URL donnée ; rejette avec la sortie en cas d’échec. */
async function command(args, url) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['node_modules/prisma/build/index.js', ...args], {
      env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.on('data', (chunk) => {
      output += chunk;
    });
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve(output) : reject(new Error(output))));
  });
}
try {
  await server.start();
  const url = `postgresql://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`;
  // Toutes les migrations du dépôt, dans l'ordre de leur nom (horodatage), comme Prisma les applique.
  const expected = (await readdir('prisma/migrations', { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const applied = async () =>
    (
      await pg.query(
        'SELECT migration_name, started_at FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY started_at, migration_name',
      )
    ).rows;
  // Deux déploiements de suite : le second ne doit rien refaire (idempotence).
  await command(['migrate', 'deploy'], url);
  const first = await applied();
  assert.deepEqual(
    first.map((row) => row.migration_name),
    expected,
  );
  await command(['migrate', 'deploy'], url);
  assert.deepEqual(await applied(), first);
  await command(
    ['migrate', 'diff', '--from-config-datasource', '--to-schema', 'prisma/schema.prisma', '--exit-code'],
    url,
  );
  console.log(
    `PASS Prisma Migrate : ${expected.length} migrations appliquées dans l’ordre, second passage idempotent et schéma conforme.`,
  );
} finally {
  await server.stop();
  await pg.close();
}
