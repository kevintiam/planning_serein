/**
 * Régression déterministe de la lecture concurrente : le double de base simule
 * une écriture validée après la lecture de publication, et l'instantané PostgreSQL.
 * PGlite sérialise les transactions et ne peut pas reproduire seul cet entrelacement.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';

// prisma.js garde le premier client chargé : ce relais transmet chaque appel au double du test en cours.
let currentPrisma;
const relay = new Proxy({}, { get: (_, name) => currentPrisma[name] });

/** Deux lectures de suite, la retouche étant validée pendant la première. */
async function readTwice(role) {
  const user = { id: 'participant', team_id: 'team', role, team: { name: 'Équipe' } };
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
  const copy = [{ id: 'déjà-publiée', participant_id: user.id }];
  let state = { published_at: new Date(), published_tasks: copy, tasks: [task('déjà-publiée', 10)] };
  let committed = false;
  // Chaque lecture choisit son état dans la base courante ou dans l'instantané de transaction.
  const client = (read) => ({
    schedule: {
      findUnique: async () => {
        const { published_at, published_tasks } = read();
        if (!committed) {
          committed = true;
          state = { ...state, published_at: null, tasks: [...state.tasks, task('nouveau-brouillon', 12)] };
        }
        return { published_at, published_tasks };
      },
    },
    user: { findMany: async () => [] },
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
  currentPrisma = fakePrisma;
  globalThis.prisma = relay;
  try {
    const { GET } = await import('../src/app/api/planning/route.js');
    const request = () =>
      new NextRequest(`http://localhost/api/planning?month=${month}`, {
        headers: { cookie: 'planning_session=test' },
      });
    const views = [];
    for (let i = 0; i < 2; i++) {
      const response = await GET(request());
      assert.equal(response.status, 200);
      const { published, tasks } = await response.json();
      views.push({ published, tasks: tasks.map((t) => t.id) });
      assert.equal(committed, true);
      assert.equal(state.published_at, null);
    }
    return views;
  } finally {
    if (previous === undefined) delete globalThis.prisma;
    else globalThis.prisma = previous;
  }
}

test('Administrateur : jamais l’état « publié » avec une tâche ajoutée depuis', async () => {
  assert.deepEqual(await readTwice('admin'), [
    { published: true, tasks: ['déjà-publiée'] },
    { published: false, tasks: ['déjà-publiée', 'nouveau-brouillon'] },
  ]);
});

test('Participant : la version publiée avant et après la retouche, jamais la tâche ajoutée', async () => {
  const kept = { published: true, tasks: ['déjà-publiée'] };
  assert.deepEqual(await readTwice('participant'), [kept, kept]);
});
