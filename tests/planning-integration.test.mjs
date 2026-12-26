/** Isolation entre équipes et requêtes concurrentes sur les vraies routes avec Prisma/PGlite. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { planningDb, call, slot } from './helpers/planning-db.mjs';

test('Planning : isolation de deux équipes et mutations concurrentes', async (t) => {
  const db = await planningDb();
  try {
    await t.test('Une équipe ne peut ni lire ni modifier les données de l’autre', async () => {
      const a = await db.team();
      const b = await db.team();
      const create = (team, participantId) =>
        call(db.tasks.POST, team.admin.token, {
          method: 'POST',
          body: slot(participantId),
        });
      const taskA = await create(a, a.participant.id);
      const taskB = await create(b, b.participant.id);
      assert.equal(taskA.status, 201);
      assert.equal(taskB.status, 201);
      assert.equal((await create(a, b.participant.id)).status, 409);
      assert.equal(
        (
          await call(db.tasks.DELETE, a.admin.token, {
            method: 'DELETE',
            body: { id: taskB.data.id },
          })
        ).status,
        404,
      );

      const publish = (team) =>
        call(db.publish, team.admin.token, {
          method: 'POST',
          body: { month: '2099-11', team_id: b.id },
        });
      assert.equal((await publish(a)).status, 200);
      const getMonth = (token) =>
        call(db.planning, token, {
          url: `/api/planning?month=2099-11&team_id=${b.id}`,
        });
      const adminA = await getMonth(a.admin.token);
      assert.equal(adminA.status, 200);
      assert.deepEqual(
        adminA.data.members.map((u) => u.id),
        [a.participant.id],
      );
      assert.deepEqual(
        adminA.data.declarations.map((d) => d.user_id),
        [a.participant.id],
      );
      assert.deepEqual(
        adminA.data.tasks.map((task) => task.id),
        [taskA.data.id],
      );
      assert.equal((await getMonth(b.participant.token)).data.published, false);
      assert.deepEqual((await getMonth(b.participant.token)).data.tasks, []);
      assert.equal((await publish(b)).status, 200);
      assert.deepEqual(
        (await getMonth(a.participant.token)).data.tasks.map((task) => task.id),
        [taskA.data.id],
      );

      assert.equal(
        (
          await call(db.declarations, b.participant.token, {
            method: 'PUT',
            body: { month: '2099-11', days: ['2099-11-10'], confirm: true, user_id: a.participant.id },
          })
        ).status,
        200,
      );
      const participantA = await getMonth(a.participant.token);
      assert.deepEqual(participantA.data.members, []);
      assert.deepEqual(participantA.data.absences, []);
      assert.deepEqual((await getMonth(a.admin.token)).data.absences, []);
      assert.deepEqual(
        participantA.data.declarations.map((d) => d.user_id),
        [a.participant.id],
      );
      assert.deepEqual((await getMonth(b.participant.token)).data.absences, [
        { user_id: b.participant.id, day: '2099-11-10' },
      ]);
      const freeA = await call(db.available, a.admin.token, {
        url: '/api/available?day=2099-11-10&start=19:00&end=21:00',
      });
      assert.deepEqual(
        freeA.data.members.map((u) => u.id),
        [a.participant.id],
      );

      const originalB = await db.prisma.team.findUnique({ where: { id: b.id } });
      assert.equal(
        (await call(db.invitation, a.admin.token, { method: 'POST', body: { team_id: b.id } })).status,
        200,
      );
      assert.equal(
        (await db.prisma.team.findUnique({ where: { id: b.id } })).invite_hash,
        originalB.invite_hash,
      );
      assert.ok(await db.prisma.task.findUnique({ where: { id: taskB.data.id } }));
    });

    await t.test('Deux affectations simultanées qui se chevauchent : une seule acceptée', async () => {
      const team = await db.team();
      const results = await Promise.all(
        [slot(team.participant.id), slot(team.participant.id, { start: '20:00', end: '22:00' })].map((body) =>
          call(db.tasks.POST, team.admin.token, { method: 'POST', body }),
        ),
      );
      assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
      assert.equal(await db.prisma.task.count({ where: { team_id: team.id } }), 1);
      const loser = results.findIndex((r) => r.status === 409);
      const adjacent = loser === 0 ? { start: '19:00', end: '20:00' } : { start: '21:00', end: '22:00' };
      assert.equal(
        (
          await call(db.tasks.POST, team.admin.token, {
            method: 'POST',
            body: slot(team.participant.id, adjacent),
          })
        ).status,
        201,
      );
    });

    await t.test(
      'Publication et nouvelle absence simultanées : aucun planning publié en conflit',
      async () => {
        const team = await db.team();
        assert.equal(
          (
            await call(db.tasks.POST, team.admin.token, {
              method: 'POST',
              body: slot(team.participant.id),
            })
          ).status,
          201,
        );
        const [publication, declaration] = await Promise.all([
          call(db.publish, team.admin.token, { method: 'POST', body: { month: '2099-11' } }),
          call(db.declarations, team.participant.token, {
            method: 'PUT',
            body: { month: '2099-11', days: ['2099-11-09'], confirm: true },
          }),
        ]);
        assert.ok([200, 409].includes(publication.status));
        assert.equal(declaration.status, 200);
        const admin = await call(db.planning, team.admin.token, { url: '/api/planning?month=2099-11' });
        assert.equal(admin.data.published, false);
        assert.equal(admin.data.tasks[0].conflict, true);
        const participant = await call(db.planning, team.participant.token, {
          url: '/api/planning?month=2099-11',
        });
        // Publication passée la première : sa version reste visible ; sinon elle a été refusée.
        assert.equal(participant.data.tasks.length, publication.status === 200 ? 1 : 0);
      },
    );
  } finally {
    await db.close();
  }
});
