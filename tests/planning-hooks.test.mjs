/**
 * Tests des actions des hooks sans navigateur : seules les primitives React et
 * le routeur sont remplacés. Les hooks et leurs appels fetch restent ceux du projet.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

let values = [];
let cursor = 0;
const runtime = {
  useState(initial) {
    const index = cursor++;
    if (!(index in values)) values[index] = typeof initial === 'function' ? initial() : initial;
    return [
      values[index],
      (value) => {
        values[index] = typeof value === 'function' ? value(values[index]) : value;
      },
    ];
  },
  // Les chargements automatiques ne sont pas exécutés ; les tests déclenchent les actions.
  useEffect() {},
  useCallback(fn) {
    return fn;
  },
};
globalThis.planningHookRuntime = runtime;
const moduleUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
const react = moduleUrl(
  'export const { useState, useEffect, useCallback } = globalThis.planningHookRuntime;',
);
const router = moduleUrl('export const useRouter = () => ({ push() {}, replace() {}, refresh() {} });');
const loader = registerHooks({
  resolve(specifier, context, next) {
    if (/\/src\/hooks\/use(Planning|Declaration)\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: react, shortCircuit: true };
      if (specifier === 'next/navigation') return { url: router, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

/** Rejoue un hook avec les états issus de ses actions précédentes. */
function render(hook) {
  cursor = 0;
  return hook();
}

test('Actions du planning et clôture du mois dans les hooks', async (t) => {
  try {
    const { usePlanning } = await import('../src/hooks/usePlanning.js');
    const { useDeclaration } = await import('../src/hooks/useDeclaration.js');

    await t.test('Le nouveau code est conservé même si le rechargement échoue', async (t) => {
      values = [];
      const calls = [];
      t.mock.method(globalThis, 'fetch', async (url) => {
        calls.push(url);
        if (url === '/api/invitation') return Response.json({ invitation: 'nouveau-code' });
        throw new Error('Réseau indisponible');
      });
      // Le mois vient de l'adresse : il est passé en paramètre.
      const planning = () => usePlanning('2026-11');
      await render(planning).invite();
      const model = render(planning);
      assert.equal(model.invitation, 'nouveau-code');
      assert.match(model.message, /Nouveau code créé/);
      assert.match(model.error, /Action enregistrée/);
      assert.equal(model.busy, false);
      // Le rechargement lit le mois reçu en paramètre.
      assert.deepEqual(calls, ['/api/invitation', '/api/planning?month=2026-11']);

      // Un refus serveur ultérieur laisse visible le dernier code effectivement créé.
      t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ error: 'Session expirée' }, { status: 401 }),
      );
      await model.invite();
      const rejected = render(planning);
      assert.equal(rejected.invitation, 'nouveau-code');
      assert.equal(rejected.message, '');
      assert.equal(rejected.error, 'Session expirée');

      // Changement d'onglet ou de mois : Workspace est remonté (états à zéro), le code reste affiché.
      values = [];
      const remounted = render(() => usePlanning('2026-12'));
      assert.equal(remounted.invitation, 'nouveau-code');
      assert.equal(remounted.message, '');

      // Après la déconnexion, le code n'est jamais montré au compte suivant.
      t.mock.method(globalThis, 'fetch', async () => Response.json({}));
      await remounted.logout();
      values = [];
      assert.equal(render(planning).invitation, '');
    });

    await t.test('Novembre reste modifiable jusqu’au 1er décembre à 12 h UTC', (t) => {
      values = [];
      t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-01T05:00:00Z') });
      const declaration = () => useDeclaration({ id: 'participant' }, '2026-11', null, async () => {});
      assert.equal(render(declaration).closed, false);
      t.mock.timers.setTime(new Date('2026-12-01T12:00:00Z').getTime());
      assert.equal(render(declaration).closed, true);
    });
  } finally {
    loader.deregister();
    delete globalThis.planningHookRuntime;
  }
});
