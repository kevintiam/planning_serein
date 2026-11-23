/** Base jetable et utilisateurs de test : aucune URL Neon n'est chargée. */
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { NextRequest } from 'next/server';
import { sha256 } from '../../src/lib/crypto.js';
import { ACTIVITIES } from '../../src/domain/activities.js';

/** Appel direct d'une vraie route, avec un cookie de session et un corps facultatif. */
export async function call(handler, token, { method = 'GET', url = '/api', body } = {}) {
  const response = await handler(
    new NextRequest(`http://localhost${url}`, {
      method,
      headers: { 'content-type': 'application/json', cookie: `planning_session=${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  return { status: response.status, data: await response.json() };
}

/** PostgreSQL embarqué avec plusieurs connexions ; PGlite sérialise les transactions. */
export async function planningDb() {
  const pg = new PGlite();
  const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1', maxConnections: 5 });
  let prisma;
  const close = async () => {
    if (prisma) await prisma.$disconnect();
    await server.stop();
    await pg.close();
  };
  try {
    await pg.exec(await readFile('prisma/migrations/20261108000000_init/migration.sql', 'utf8'));
    await server.start();
    process.env.DATABASE_URL = `postgresql://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`;
    process.env.DATABASE_POOL_MAX = '5';
    ({ prisma } = await import('../../src/lib/prisma.js'));
    const { createSession } = await import('../../src/lib/auth.js');
    const planning = (await import('../../src/app/api/planning/route.js')).GET;
    const tasks = await import('../../src/app/api/tasks/route.js');
    const publish = (await import('../../src/app/api/publish/route.js')).POST;
    const declarations = (await import('../../src/app/api/declarations/route.js')).PUT;
    const available = (await import('../../src/app/api/available/route.js')).GET;
    const invitation = (await import('../../src/app/api/invitation/route.js')).POST;

    // Les comptes sont créés sans bcrypt : ces tests portent sur les autorisations et le planning.
    async function team() {
      const id = randomUUID();
      await prisma.team.create({ data: { id, name: id, invite_hash: sha256(id) } });
      const users = {};
      for (const role of ['admin', 'participant']) {
        const user = await prisma.user.create({
          data: {
            team_id: id,
            name: role,
            email: `${randomUUID()}@example.test`,
            password_hash: 'unused',
            role,
          },
        });
        users[role] = { ...user, token: await createSession(user.id) };
      }
      await prisma.declaration.create({
        data: {
          team_id: id,
          user_id: users.participant.id,
          month: '2099-11',
          confirmed_at: new Date(),
        },
      });
      return { id, ...users };
    }

    return { prisma, team, planning, tasks, publish, declarations, available, invitation, close };
  } catch (error) {
    await close();
    throw error;
  }
}

/** Créneau utilisé pour les affectations, avec possibilité de changer les horaires. */
export function slot(participantId, extra = {}) {
  return { participantId, day: '2099-11-09', start: '19:00', end: '21:00', title: ACTIVITIES[0], ...extra };
}
