/**
 * Tests des actions des hooks sans navigateur : seules les primitives React et
 * le routeur sont remplacés. Les hooks et leurs appels fetch restent ceux du projet.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

let values = [];
let cursor = 0;
let effect;
let path;
let redirects;
const ADMIN = { id: 'a', role: 'admin' };
const PARTICIPANT = { id: 'p', role: 'participant' };
const event = { preventDefault() {} };
const expired = () => Response.json({ error: 'Session expirée' }, { status: 401 });
const runtime = {
  usePathname: () => path,
  useRouter: () => ({ replace: (url) => redirects.push(url), refresh() {} }),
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
  // Les tests de chargement initial peuvent déclencher l'effet du hook et son annulation.
  useEffect(fn) {
    effect = fn;
  },
  useCallback(fn) {
    return fn;
  },
  useRef(initial) {
    return runtime.useState({ current: initial })[0];
  },
  useSyncExternalStore(subscribe, read) {
    return read();
  },
};
globalThis.planningHookRuntime = runtime;
const moduleUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
const react = moduleUrl(
  'export const { useState, useEffect, useCallback, useRef, useSyncExternalStore } = globalThis.planningHookRuntime;',
);
const router = moduleUrl('export const { useRouter, usePathname } = globalThis.planningHookRuntime;');
const loader = registerHooks({
  resolve(specifier, context, next) {
    if (/\/src\/hooks\/use\w+\.js$/.test(context.parentURL ?? '')) {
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

test('Actions du planning, session et clôture du mois dans les hooks', async (t) => {
  try {
    const { usePlanning } = await import('../src/hooks/usePlanning.js');
    const { useDeclaration } = await import('../src/hooks/useDeclaration.js');
    const { useTaskForm } = await import('../src/hooks/useTaskForm.js');
    const { useAuthForm } = await import('../src/hooks/useAuthForm.js');
    const { clearInvitation } = await import('../src/hooks/useInvitation.js');
    const planning = () => usePlanning('2026-11', ADMIN);
    t.beforeEach(() => {
      values = [];
      redirects = [];
      path = '/admin/equipe/2026-11';
      clearInvitation();
    });

    await t.test('Le nouveau code est conservé même si le rechargement échoue', async (t) => {
      const calls = [];
      t.mock.method(globalThis, 'fetch', async (url) => {
        calls.push(url);
        if (url === '/api/invitation') return Response.json({ invitation: 'nouveau-code' });
        throw new Error('Réseau indisponible');
      });
      // Le mois vient de l'adresse : il est passé en paramètre.
      await render(planning).invite();
      const model = render(planning);
      assert.equal(model.invitation, 'nouveau-code');
      assert.match(model.message, /Nouveau code créé/);
      assert.match(model.error, /Action enregistrée/);
      assert.equal(model.busy, false);
      // Le rechargement lit le mois reçu en paramètre.
      assert.deepEqual(calls, ['/api/invitation', '/api/planning?month=2026-11']);

      // Un 403 laisse visible le dernier code effectivement créé.
      t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ error: 'Accès refusé' }, { status: 403 }),
      );
      await model.invite();
      const rejected = render(planning);
      assert.equal(rejected.invitation, 'nouveau-code');
      assert.equal(rejected.message, '');
      assert.equal(rejected.error, 'Accès refusé');
      assert.deepEqual(redirects, []);

      // Changement d'onglet ou de mois : Workspace est remonté (états à zéro), le code reste affiché.
      values = [];
      const remounted = render(() => usePlanning('2026-12', ADMIN));
      assert.equal(remounted.invitation, 'nouveau-code');
      assert.equal(remounted.message, '');
      assert.equal(render(() => usePlanning('2026-12', PARTICIPANT)).invitation, '');
      assert.equal(render(() => usePlanning('2026-12', { ...ADMIN, id: 'b' })).invitation, '');

      // Après la déconnexion, le code n'est jamais montré au compte suivant.
      t.mock.method(globalThis, 'fetch', async () => Response.json({}));
      await remounted.logout();
      values = [];
      assert.equal(render(planning).invitation, '');
      assert.deepEqual(redirects, ['/connexion']);
    });

    await t.test(
      '401 à la création du code ou au rechargement du mois, sans nouvelle tentative',
      async (t) => {
        const calls = [];
        t.mock.method(globalThis, 'fetch', async (url) => {
          calls.push(url);
          if (calls.length === 1) return Response.json({ invitation: 'secret' });
          return expired();
        });
        await render(planning).invite();
        assert.deepEqual(calls, ['/api/invitation', '/api/planning?month=2026-11']);
        assert.deepEqual(redirects, ['/connexion?retour=%2Fadmin%2Fequipe%2F2026-11']);
        assert.equal(render(planning).invitation, '');
        redirects = [];
        await render(planning).invite();
        assert.equal(calls.length, 3);
        assert.deepEqual(redirects, ['/connexion?retour=%2Fadmin%2Fequipe%2F2026-11']);
      },
    );

    for (const [label, hook, api] of [
      ['du planning', planning, '/api/planning?month=2026-11'],
      [
        'des personnes disponibles',
        () => useTaskForm('2026-11-01'),
        '/api/available?day=2026-11-01&start=19%3A00&end=21%3A00',
      ],
    ]) {
      await t.test(`Chargement ${label} avec session expirée ou requête annulée`, async (t) => {
        path = '/admin/planning/2026-11';
        const request = t.mock.method(globalThis, 'fetch', async () => expired());
        render(hook);
        const cancel = effect();
        cancel();
        await new Promise(setImmediate);
        assert.deepEqual(redirects, []);
        assert.equal(render(hook).error, '');
        effect();
        await new Promise(setImmediate);
        assert.equal(request.mock.callCount(), 2);
        assert.equal(request.mock.calls[1].arguments[0], api);
        assert.deepEqual(redirects, ['/connexion?retour=%2Fadmin%2Fplanning%2F2026-11']);
      });
    }

    await t.test('Disponibilités modifiées, un seul envoi et retour à la vue en cas de 401', async (t) => {
      path = '/participant/disponibilites/2026-11';
      const request = t.mock.method(globalThis, 'fetch', async () => expired());
      const reload = t.mock.fn();
      const declaration = () => useDeclaration(PARTICIPANT, '2026-11', null, reload);
      render(declaration).toggle('2026-11-02');
      assert.equal(request.mock.callCount(), 0);
      await render(declaration).save(false);
      assert.equal(request.mock.callCount(), 1);
      assert.equal(request.mock.calls[0].arguments[0], '/api/declarations');
      assert.equal(reload.mock.callCount(), 0);
      assert.deepEqual(redirects, ['/connexion?retour=%2Fparticipant%2Fdisponibilites%2F2026-11']);
    });

    await t.test('Création de tâche interrompue par un 401 sans rejouer l’action', async (t) => {
      path = '/admin/planning/2026-11';
      const request = t.mock.method(globalThis, 'fetch', async () => expired());
      const saved = t.mock.fn();
      await render(() => useTaskForm('2026-11-01', saved)).submit(event);
      assert.equal(request.mock.callCount(), 1);
      assert.equal(request.mock.calls[0].arguments[0], '/api/tasks');
      assert.equal(saved.mock.callCount(), 0);
      assert.deepEqual(redirects, ['/connexion?retour=%2Fadmin%2Fplanning%2F2026-11']);
    });

    await t.test('La connexion garde la destination après un mauvais mot de passe', async (t) => {
      const credentials = { email: 'user@example.org', password: 'mot de passe' };
      const login = () => useAuthForm('login', '/participant/planning/2026-11');
      const request = t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ error: 'Mot de passe incorrect' }, { status: 401 }),
      );
      await render(login).submit(event, credentials);
      assert.deepEqual(redirects, []);
      assert.equal(render(login).error, 'Mot de passe incorrect');
      request.mock.mockImplementation(async () => Response.json({ user: PARTICIPANT }));
      await render(login).submit(event, credentials);
      assert.equal(request.mock.callCount(), 2);
      assert.deepEqual(JSON.parse(request.mock.calls[1].arguments[1].body), credentials);
      assert.deepEqual(redirects, ['/participant/planning/2026-11']);
    });

    await t.test(
      'Après renvoi serveur, la connexion oublie l’invitation dès son ouverture et vérifie le rôle',
      async (t) => {
        t.mock.method(globalThis, 'fetch', async (url) => {
          if (url === '/api/invitation') return Response.json({ invitation: 'secret' });
          if (url === '/api/auth/login') return Response.json({ user: PARTICIPANT });
          return Response.json({});
        });
        await render(planning).invite();
        assert.equal(render(planning).invitation, 'secret');
        // Ouverture du formulaire (montage) : le code est oublié avant toute saisie, bouton retour compris.
        // La connexion n'efface plus rien : le code absent ensuite prouve l'effacement au montage.
        values = [];
        const login = render(() => useAuthForm('login', '/admin/equipe/2026-12'));
        effect();
        await login.submit(event, {});
        assert.deepEqual(redirects, ['/espace']);
        values = [];
        assert.equal(render(planning).invitation, '');
      },
    );

    await t.test('L’inscription conserve son contrat et redirige vers l’espace du compte', async (t) => {
      const body = {
        name: 'Alex',
        email: 'alex@example.org',
        password: 'phrase secrète',
        invitation: 'code',
      };
      const signup = () => useAuthForm('register', '/participant/planning/2026-11');
      const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ user: PARTICIPANT }));
      await render(signup).submit(event, { ...body, confirmPassword: 'autre' });
      assert.equal(request.mock.callCount(), 0);
      await render(signup).submit(event, { ...body, confirmPassword: body.password });
      assert.equal(request.mock.calls[0].arguments[0], '/api/auth/register');
      assert.deepEqual(JSON.parse(request.mock.calls[0].arguments[1].body), body);
      assert.deepEqual(redirects, ['/espace']);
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
