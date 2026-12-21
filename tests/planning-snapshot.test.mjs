/**
 * Régression déterministe de la lecture concurrente : le double de base simule
 * une écriture validée après la lecture de publication, et l'instantané PostgreSQL.
 * PGlite sérialise les transactions et ne peut pas reproduire seul cet entrelacement.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';

test('Une tâche ajoutée après la lecture de publication reste invisible au participant', async () => {
  const user = { id: 'participant', team_id: 'team', role: 'participant', team: { name: 'Équipe' } };
  const month = '2099-11';
  const task = (id, start) => ({
    id,
    participant_id: user.id,
    day: new Date(`${month}-09T00:00:00Z`),
    start_time: new Date(`1970-01-01T${start}:00:00Z`),
    end_time: new Date(`1970-01-01T${start + 1}:00:00Z`),
    title: id,
    participant: { name: 'Participant', declarations: [{ month, confirmed_at: new Date() }], absences: [] },
  });
  let state = { published_at: new Date(), tasks: [task('déjà-publiée', 10)] };
  let committed = false;
  // Chaque lecture choisit son état dans la base courante ou dans l'instantané de transaction.
  const client = (read) => ({
    schedule: {
      findUnique: async () => {
        const published_at = read().published_at;
        if (!committed) {
          committed = true;
          state = { published_at: null, tasks: [...state.tasks, task('nouveau-brouillon', 12)] };
        }
        return { published_at };
      },
    },
    declaration: { findMany: async () => [{ user_id: user.id, confirmed_at: new Date() }] },
    absence: { findMany: async () => [] },
    task: { findMany: async () => read().tasks },
  });
  const fakePrisma = {
    ...client(() => state),
    session: { findUnique: async () => ({ expires_at: new Date('2099-12-01'), user }) },
    $transaction: async (run, options) => {
      const snapshot = structuredClone(state);
      return run(client(() => (options?.isolationLevel === 'RepeatableRead' ? snapshot : state)));
    },
  };
  const previous = globalThis.prisma;
  globalThis.prisma = fakePrisma;
  try {
    const { GET } = await import('../src/app/api/planning/route.js');
    const request = () =>
      new NextRequest(`http://localhost/api/planning?month=${month}`, {
        headers: { cookie: 'planning_session=test' },
      });
    const response = await GET(request());
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(committed, true);
    assert.equal(state.published_at, null);
    assert.equal(result.published, true);
    assert.deepEqual(
      result.tasks.map((t) => t.id),
      ['déjà-publiée'],
    );
    // La requête suivante voit le brouillon et masque toutes les tâches.
    const next = await GET(request());
    assert.equal(next.status, 200);
    assert.equal((await next.json()).published, false);
    assert.deepEqual((await (await GET(request())).json()).tasks, []);
  } finally {
    if (previous === undefined) delete globalThis.prisma;
    else globalThis.prisma = previous;
  }
});
