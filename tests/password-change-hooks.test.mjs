/**
 * Hooks de la réinitialisation sans navigateur (modèle de planning-hooks.test.mjs) : seuls React et
 * le routeur sont remplacés ; useAuthForm, usePasswordReset et leurs appels fetch restent ceux du projet.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

let values = [];
let cursor = 0;
let path;
let redirects;
const PARTICIPANT = { id: 'p', role: 'participant' };
const event = { preventDefault() {} };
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
  useEffect() {},
  useCallback(fn) {
    return fn;
  },
  useSyncExternalStore(subscribe, read) {
    return read();
  },
};
globalThis.passwordHookRuntime = runtime;
const moduleUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
const react = moduleUrl(
  'export const { useState, useEffect, useCallback, useSyncExternalStore } = globalThis.passwordHookRuntime;',
);
const router = moduleUrl('export const { useRouter, usePathname } = globalThis.passwordHookRuntime;');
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

const email = 'alex@example.org';
const provisional = 'K7QM-3TXA-PW9C-HN4E';
const newPassword = 'nouvelle phrase de passe';

test('Changement du mot de passe provisoire à la connexion, et réinitialisation par l’administrateur', async (t) => {
  try {
    const { useAuthForm } = await import('../src/hooks/useAuthForm.js');
    const { usePasswordReset } = await import('../src/hooks/usePasswordReset.js');
    t.beforeEach(() => {
      values = [];
      redirects = [];
      path = '/admin/equipe/2026-11';
    });

    /** Connexion acceptée avec le provisoire : le hook passe à l'étape de changement. */
    async function provisionalLogin(t, login, change) {
      const request = t.mock.method(globalThis, 'fetch', async (url) =>
        url === '/api/auth/login' ? Response.json({ passwordChangeRequired: true }) : change(),
      );
      await render(login).submit(event, { email, password: provisional });
      return request;
    }

    await t.test(
      'Provisoire accepté : étape de changement, puis arrivée sur le retour demandé',
      async (t) => {
        const login = () => useAuthForm('login', '/participant/planning/2026-11');
        let answer = () => Response.json({ user: PARTICIPANT });
        const request = await provisionalLogin(t, login, () => answer());
        assert.deepEqual(redirects, []);
        assert.equal(render(login).changeRequired, true);
        assert.equal(render(login).error, '');

        // Confirmation différente : message sur place, aucune requête.
        await render(login).changePassword(event, { newPassword, confirmPassword: 'autre chose' });
        assert.equal(request.mock.callCount(), 1);
        assert.equal(render(login).error, 'Les deux mots de passe doivent être identiques.');

        // Refus du serveur : message sur place, l'étape reste affichée.
        answer = () =>
          Response.json(
            { error: 'Choisissez un mot de passe différent du mot de passe provisoire.' },
            { status: 400 },
          );
        await render(login).changePassword(event, { newPassword, confirmPassword: newPassword });
        assert.match(render(login).error, /différent du mot de passe provisoire/);
        assert.equal(render(login).changeRequired, true);
        assert.deepEqual(redirects, []);

        // Réussite : le provisoire gardé par le hook est renvoyé, la confirmation ne part pas.
        answer = () => Response.json({ user: PARTICIPANT });
        await render(login).changePassword(event, { newPassword, confirmPassword: newPassword });
        const [url, options] = request.mock.calls.at(-1).arguments;
        assert.equal(url, '/api/auth/password');
        assert.equal(options.method, 'POST');
        assert.deepEqual(JSON.parse(options.body), { email, password: provisional, newPassword });
        assert.deepEqual(redirects, ['/participant/planning/2026-11']);
        assert.equal(render(login).busy, false);
      },
    );

    await t.test('Retour d’un autre rôle après le changement : arrivée sur /espace', async (t) => {
      const login = () => useAuthForm('login', '/admin/equipe/2026-11');
      await provisionalLogin(t, login, () => Response.json({ user: PARTICIPANT }));
      await render(login).changePassword(event, { newPassword, confirmPassword: newPassword });
      assert.deepEqual(redirects, ['/espace']);
    });

    await t.test('Provisoire remplacé entre-temps (401) : retour à la connexion', async (t) => {
      const login = () => useAuthForm('login', '/participant/planning/2026-11');
      await provisionalLogin(t, login, () =>
        Response.json({ error: 'Courriel ou mot de passe incorrect.' }, { status: 401 }),
      );
      await render(login).changePassword(event, { newPassword, confirmPassword: newPassword });
      assert.equal(render(login).changeRequired, false);
      assert.equal(render(login).error, 'Courriel ou mot de passe incorrect.');
      assert.deepEqual(redirects, []);
    });

    await t.test(
      'Réinitialisation : confirmation, envoi unique, provisoire affiché sur sa vue',
      async (t) => {
        const view = '/admin/equipe/2026-11';
        const reset = () => usePasswordReset(view);
        const request = t.mock.method(globalThis, 'fetch', async () =>
          Response.json({ password: provisional }),
        );
        // Annuler la confirmation n'envoie rien.
        render(reset).ask({ id: 'u-1', name: 'Alex', email });
        assert.deepEqual(render(reset).target, { id: 'u-1', name: 'Alex' });
        render(reset).cancel();
        assert.equal(render(reset).target, null);
        await render(reset).confirm();
        assert.equal(request.mock.callCount(), 0);

        render(reset).ask({ id: 'u-1', name: 'Alex', email });
        await render(reset).confirm();
        assert.equal(request.mock.callCount(), 1);
        const [url, options] = request.mock.calls[0].arguments;
        assert.equal(url, '/api/members/u-1/password');
        assert.equal(options.method, 'POST');
        const model = render(reset);
        assert.deepEqual(model.shown, { name: 'Alex', password: provisional, view });
        assert.equal(model.target, null);
        assert.equal(model.busy, false);
        assert.equal(model.error, '');

        // Autre mois ou autre section : le provisoire n'est plus affiché.
        assert.equal(render(() => usePasswordReset('/admin/equipe/2026-12')).shown, null);
        assert.equal(render(() => usePasswordReset('/admin/planning/2026-11')).shown, null);
        // « Fermer » : il est oublié.
        render(reset).close();
        assert.equal(render(reset).shown, null);
      },
    );

    await t.test('Réinitialisation refusée (404) ou session expirée (401)', async (t) => {
      const reset = () => usePasswordReset('/admin/equipe/2026-11');
      t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ error: 'Participant introuvable.' }, { status: 404 }),
      );
      render(reset).ask({ id: 'u-2', name: 'Sam' });
      await render(reset).confirm();
      assert.equal(render(reset).error, 'Participant introuvable.');
      assert.equal(render(reset).target, null);
      assert.equal(render(reset).shown, null);
      assert.deepEqual(redirects, []);

      // 401 : la redirection commune mène à la connexion avec le retour vers « Mon équipe ».
      t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ error: 'Veuillez vous connecter.' }, { status: 401 }),
      );
      render(reset).ask({ id: 'u-2', name: 'Sam' });
      await render(reset).confirm();
      assert.deepEqual(redirects, ['/connexion?retour=%2Fadmin%2Fequipe%2F2026-11']);
      assert.equal(render(reset).shown, null);
    });
  } finally {
    loader.deregister();
    delete globalThis.passwordHookRuntime;
  }
});
