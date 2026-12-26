/**
 * Version publiée conservée (R9, AD-6) : pendant une retouche ou après un conflit, le participant garde la
 * dernière version publiée. Vraies routes et vraie migration sur une base PGlite jetable.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { canPublish } from '../src/domain/publication.js';
import { planningDb, call, slot } from './helpers/planning-db.mjs';

const MONTH = '2099-11';

test('Version publiée : conservée pendant les retouches, remplacée à la publication suivante', async (t) => {
  const db = await planningDb();
  try {
    const { admin, participant } = await db.team();
    const month = async (user) =>
      (await call(db.planning, user.token, { url: `/api/planning?month=${MONTH}` })).data;
    const seen = async () => {
      const data = await month(participant);
      return { published: data.published, tasks: data.tasks.map(({ day, start }) => `${day} ${start}`) };
    };
    const assign = async (extra) => {
      const result = await call(db.tasks.POST, admin.token, {
        method: 'POST',
        body: slot(participant.id, extra),
      });
      assert.equal(result.status, 201);
      return result.data.id;
    };
    const remove = (id) => call(db.tasks.DELETE, admin.token, { method: 'DELETE', body: { id } });
    const publish = async () =>
      (await call(db.publish, admin.token, { method: 'POST', body: { month: MONTH } })).status;
    const declare = (days, confirm = true) =>
      call(db.declarations, participant.token, { method: 'PUT', body: { month: MONTH, days, confirm } });

    const first = await assign();
    await t.test('Jamais publié : le participant ne voit rien', async () => {
      assert.deepEqual(await seen(), { published: false, tasks: [] });
      assert.equal((await month(admin)).has_published_version, false);
    });

    await t.test('Publié : même forme de tâche que celle de l’administrateur', async () => {
      assert.equal(await publish(), 200);
      assert.deepEqual((await month(participant)).tasks, (await month(admin)).tasks);
      assert.equal((await month(participant)).tasks.length, 1);
    });

    let second;
    await t.test('Retouche : l’ancienne version reste, puis la nouvelle la remplace', async () => {
      second = await assign({ day: '2099-11-12' });
      assert.equal((await remove(first)).status, 200);
      assert.equal((await month(admin)).published, false);
      assert.deepEqual(await seen(), { published: true, tasks: ['2099-11-09 19:00'] });
      assert.equal(await publish(), 200);
      assert.deepEqual(await seen(), { published: true, tasks: ['2099-11-12 19:00'] });
    });

    await t.test(
      'Conflit : brouillon pour l’administrateur, version gardée pour le participant',
      async () => {
        assert.equal((await declare(['2099-11-12'])).data.conflict, true);
        const draft = await month(admin);
        assert.equal(draft.published, false);
        assert.equal(draft.tasks[0].conflict, true);
        assert.equal(await publish(), 409);
        assert.deepEqual(await seen(), { published: true, tasks: ['2099-11-12 19:00'] });
        // L'alerte de conflit s'adresse à l'administrateur : rien de tel dans la version publiée.
        assert.equal((await month(participant)).tasks[0].conflict, false);
      },
    );

    await t.test('Mois vidé : publiable, et le participant n’a plus de tâche', async () => {
      assert.equal((await remove(second)).status, 200);
      const empty = await month(admin);
      assert.deepEqual(empty.tasks, []);
      assert.equal(canPublish(empty), true);
      assert.equal(await publish(), 200);
      assert.deepEqual(await seen(), { published: true, tasks: [] });
    });

    await t.test(
      'Un participant ne reçoit que ses tâches, jamais l’existence de celles des autres',
      async () => {
        const other = await db.prisma.user.create({
          data: {
            team_id: admin.team_id,
            name: 'Autre',
            email: `${randomUUID()}@example.test`,
            password_hash: 'unused',
            role: 'participant',
          },
        });
        const { createSession } = await import('../src/lib/auth.js');
        await assign({ day: '2099-11-16' });
        assert.equal(await publish(), 200);
        const data = await month({ token: await createSession(other.id) });
        assert.equal(data.published, true);
        assert.deepEqual(data.tasks, []);
        assert.equal(JSON.stringify(data).includes(participant.id), false);
      },
    );
  } finally {
    await db.close();
  }
});

test('canPublish : brouillon sans conflit, avec une tâche ou une version publiée à remplacer', () => {
  const data = (extra) => ({ published: false, has_published_version: false, tasks: [{}], ...extra });
  assert.equal(canPublish(null), false);
  assert.equal(canPublish(data()), true);
  assert.equal(canPublish(data({ published: true, has_published_version: true })), false);
  assert.equal(canPublish(data({ tasks: [{ conflict: true }] })), false);
  assert.equal(canPublish(data({ tasks: [] })), false);
  assert.equal(canPublish(data({ tasks: [], has_published_version: true })), true);
});

test('Migration : les mois déjà publiés reçoivent leur copie, pas les brouillons', async () => {
  const pg = new PGlite();
  try {
    const names = (await readdir('prisma/migrations', { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    const target = names.indexOf('20261226000000_version_publiee');
    assert.ok(target >= 0);
    const apply = async (name) => pg.exec(await readFile(`prisma/migrations/${name}/migration.sql`, 'utf8'));
    for (const name of names.slice(0, target)) await apply(name);
    const [team, user, late, early] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    await pg.query(`INSERT INTO teams (id, name, invite_hash) VALUES ($1, 'Équipe', repeat('a', 64))`, [
      team,
    ]);
    await pg.query(
      `INSERT INTO users (id, team_id, name, email, password_hash, role)
       VALUES ($1, $2, 'P', 'p@example.test', 'x', 'participant')`,
      [user, team],
    );
    await pg.query(
      `INSERT INTO tasks (id, team_id, participant_id, day, start_time, end_time, title) VALUES
       ($3, $1, $2, '2026-10-31', '19:00', '21:30', 'Photo'), ($4, $1, $2, '2026-10-01', '09:05', '10:00', 'Stories'),
       (gen_random_uuid(), $1, $2, '2026-11-01', '09:00', '10:00', 'Photo')`,
      [team, user, late, early],
    );
    await pg.query(
      `INSERT INTO schedules (team_id, month, published_at) VALUES
       ($1, '2026-09', now()), ($1, '2026-10', now()), ($1, '2026-11', NULL)`,
      [team],
    );
    await apply(names[target]);
    const { rows } = await pg.query(
      'SELECT published_tasks, published_at, version_published_at FROM schedules ORDER BY month',
    );
    const task = (id, day, start, end, title) => ({ id, participant_id: user, day, start, end, title });
    assert.deepEqual(rows[0].published_tasks, []);
    assert.deepEqual(rows[1].published_tasks, [
      task(early, '2026-10-01', '09:05', '10:00', 'Stories'),
      task(late, '2026-10-31', '19:00', '21:30', 'Photo'),
    ]);
    assert.deepEqual(rows[1].version_published_at, rows[1].published_at);
    assert.equal(rows[2].published_tasks, null);
    assert.equal(rows[2].version_published_at, null);
  } finally {
    await pg.close();
  }
});
