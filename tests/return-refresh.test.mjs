/**
 * Actualisation au retour et « Réessayer » (R16) : vrais hooks usePlanning, useDeclaration et useReturnRefresh ;
 * seuls React, le routeur, le document et fetch sont remplacés (modèle de planning-hooks.test.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { read } from './helpers/css.mjs';

let values = [];
let cursor = 0;
let effects = [];
const runtime = {
  useState(initial) {
    const index = cursor++;
    if (!(index in values)) values[index] = initial;
    const set = (value) => (values[index] = typeof value === 'function' ? value(values[index]) : value);
    return [values[index], set];
  },
  useRef: (initial) => runtime.useState({ current: initial })[0],
  useEffect: (fn) => effects.push(fn),
  useCallback: (fn) => fn,
  useSyncExternalStore: (_, getValue) => getValue(),
  usePathname: () => '/admin/planning/2027-01',
  useRouter: () => ({ replace() {}, refresh() {} }),
};
globalThis.returnRuntime = runtime;
const moduleUrl = (names) =>
  `data:text/javascript,${encodeURIComponent(`export const { ${names} } = globalThis.returnRuntime;`)}`;
const react = moduleUrl('useState, useRef, useEffect, useCallback, useSyncExternalStore');
const router = moduleUrl('usePathname, useRouter');
registerHooks({
  resolve(specifier, context, next) {
    if (/\/src\/hooks\/use\w+\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: react, shortCircuit: true };
      if (specifier === 'next/navigation') return { url: router, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const { usePlanning } = await import('../src/hooks/usePlanning.js');
const { useDeclaration } = await import('../src/hooks/useDeclaration.js');
const { useReturnRefresh } = await import('../src/hooks/useReturnRefresh.js');

/** Rejoue un hook avec les états laissés par les actions précédentes. */
function render(hook) {
  cursor = 0;
  effects = [];
  return hook();
}
const planning = () => usePlanning('2027-01', { id: 'a', role: 'admin' });
const month = (name) => ({ tasks: [], published: false, name });
const cut = () => Promise.reject(new TypeError('Failed to fetch'));
/** Réponses successives de fetch ; rend les appels « MÉTHODE adresse ». */
function network(t, ...replies) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', (url, options) => {
    calls.push(`${options?.method ?? 'GET'} ${url}`);
    return replies.shift()();
  });
  return calls;
}
const json = (body, status) => async () => Response.json(body, { status });
const READ = 'GET /api/planning?month=2027-01';

test.beforeEach(() => {
  values = [];
});

test('Mois illisible : message en français, puis « Réessayer » le recharge', async (t) => {
  const calls = network(t, cut, json(month('lu')));
  render(planning);
  effects[0]();
  await new Promise(setImmediate);
  const failed = render(planning);
  assert.equal(failed.error, 'Connexion impossible. Vérifiez votre réseau.');
  assert.deepEqual([failed.data, failed.loading], [null, false]);
  await failed.retry();
  const model = render(planning);
  assert.deepEqual([model.data.name, model.error, model.loading], ['lu', '', false]);
  assert.deepEqual(calls, [READ, READ]);
});

test('Actualisation en échec : l’écran reste affiché, l’erreur part à la lecture réussie', async (t) => {
  network(t, json(month('ancien')), cut, json(month('neuf')));
  await render(planning).refresh();
  await render(planning).refresh();
  const stale = render(planning);
  assert.deepEqual([stale.data.name, stale.loading], ['ancien', false]);
  assert.match(stale.error, /n’a pas pu être actualisé/);
  await stale.refresh();
  assert.deepEqual([render(planning).data.name, render(planning).error], ['neuf', '']);
});

test('« Réessayer » rejoue une action refusée, jamais une action déjà enregistrée', async (t) => {
  const publish = 'POST /api/publish';
  const ok = json({ published: true });
  const calls = network(t, cut, ok, cut, json(month('publié')));
  await render(planning).publish();
  // Publication interrompue : rejouée. Elle réussit, mais la lecture échoue.
  await render(planning).retry();
  const saved = render(planning);
  assert.match(saved.error, /Action enregistrée/);
  // Seule la lecture est refaite.
  await saved.retry();
  assert.equal(render(planning).error, '');
  assert.deepEqual(calls, [publish, publish, READ, READ]);
});

test('Deux lectures croisées : la plus ancienne, arrivée en dernier, est ignorée', async (t) => {
  let release;
  const slow = () => new Promise((resolve) => (release = () => resolve(Response.json(month('périmé')))));
  network(t, slow, json(month('récent')));
  const model = render(planning);
  const first = model.reload();
  await model.reload();
  release();
  await first;
  assert.equal(render(planning).data.name, 'récent');
});

test('Jours cochés pendant une actualisation : la saisie est gardée', () => {
  const user = { id: 'p' };
  let data = { absences: [], declarations: [] };
  const declaration = () => useDeclaration(user, '2027-01', data, async () => {});
  render(declaration).toggle('2027-01-05');
  data = { absences: [{ user_id: 'p', day: '2027-01-20' }], declarations: [] };
  render(declaration);
  effects[0]();
  assert.deepEqual([render(declaration).days, render(declaration).dirty], [['2027-01-05'], true]);
  // Sans saisie en cours, les jours enregistrés font foi.
  values = [];
  render(declaration);
  effects[0]();
  assert.deepEqual(render(declaration).days, ['2027-01-20']);
});

test('« Réessayer » renvoie la déclaration telle qu’elle était demandée (validation)', async (t) => {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    sent.push(JSON.parse(body));
    if (sent.length === 1) return cut();
    return Response.json({ saved: true, conflict: false });
  });
  const declaration = () => useDeclaration({ id: 'p' }, '2027-01', null, async () => {});
  await render(declaration).save(true);
  await render(declaration).retry();
  assert.deepEqual(sent, Array(2).fill({ month: '2027-01', days: [], confirm: true }));
  assert.equal(render(declaration).error, '');
});

test('Retour : une seule actualisation par retour, aucune page cachée ni action en cours', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const page = new EventTarget();
  page.visibilityState = 'visible';
  const before = [globalThis.document, globalThis.window];
  Object.assign(globalThis, { document: page, window: new EventTarget() });
  try {
    const refresh = t.mock.fn();
    let enabled = true;
    let stop;
    const mount = () => {
      stop?.();
      render(() => useReturnRefresh(refresh, enabled));
      stop = effects[0]();
    };
    const back = () => {
      page.dispatchEvent(new Event('visibilitychange'));
      globalThis.window.dispatchEvent(new Event('focus'));
    };
    mount();
    back();
    assert.equal(refresh.mock.callCount(), 1);
    t.mock.timers.setTime(1_005_000);
    page.visibilityState = 'hidden';
    back();
    assert.equal(refresh.mock.callCount(), 1);
    page.visibilityState = 'visible';
    enabled = false;
    mount();
    back();
    assert.equal(refresh.mock.callCount(), 1);
    enabled = true;
    mount();
    back();
    assert.equal(refresh.mock.callCount(), 2);
    stop();
    t.mock.timers.setTime(1_010_000);
    back();
    assert.equal(refresh.mock.callCount(), 2);
  } finally {
    Object.assign(globalThis, { document: before[0], window: before[1] });
  }
});

test('Aucun message ne renvoie au bouton « recharger » du navigateur', () => {
  const workspace = read('src/components/Workspace.jsx');
  assert.doesNotMatch(workspace, /rechargeant la page/);
  assert.match(workspace, /onRetry=\{model\.failure\.retry\}/);
  assert.match(read('src/app/error.jsx'), /onClick=\{\(\) => retry\(\)\}/);
});
