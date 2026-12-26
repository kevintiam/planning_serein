/**
 * Navigation de l'espace connecté sans navigateur : le vrai useWorkspace (avec les vrais
 * usePlanning et useDeclaration), seuls React, le routeur et window.confirm sont remplacés
 * (modèle de planning-hooks.test.mjs). Vérifie la seule fonction de navigation (C16).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

let values = [];
let cursor = 0;
// pending : réponse du faux useTransition ; inTransition : vrai pendant le rappel de startTransition.
let pending = false;
let inTransition = false;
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
  // Aucun chargement automatique : seule la navigation est testée.
  useEffect() {},
  useCallback(fn) {
    return fn;
  },
  useRef(initial) {
    return runtime.useState({ current: initial })[0];
  },
  useSyncExternalStore(subscribe, read) {
    return read();
  },
  useTransition() {
    return [
      pending,
      (fn) => {
        inTransition = true;
        fn();
        inTransition = false;
      },
    ];
  },
};
// Faux routeur : garde chaque router.push(adresse, options) et vérifie qu'il est fait en transition.
let pushes = [];
let path;
const replacements = [];
globalThis.workspaceHookRuntime = runtime;
globalThis.workspaceRouter = {
  usePathname: () => path,
  push: (url, options) => {
    assert.ok(inTransition, 'router.push hors de startTransition');
    pushes.push([url, options]);
  },
  replace: (url) => replacements.push(url),
  refresh() {},
};
const moduleUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
const react = moduleUrl(
  'export const { useState, useEffect, useCallback, useRef, useTransition, useSyncExternalStore } = globalThis.workspaceHookRuntime;',
);
const router = moduleUrl(
  'export const useRouter = () => globalThis.workspaceRouter, usePathname = globalThis.workspaceRouter.usePathname;',
);
const loader = registerHooks({
  resolve(specifier, context, next) {
    if (/\/src\/hooks\/use\w+\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: react, shortCircuit: true };
      if (specifier === 'next/navigation') return { url: router, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

// Faux window.confirm : répond `answer` et garde les questions posées.
let answer = true;
let asked = [];
globalThis.window = {
  confirm: (question) => {
    asked.push(question);
    return answer;
  },
};

const ADMIN = { id: 'admin', role: 'admin' };
const PARTICIPANT = { id: 'participant', role: 'participant' };
// Vrai hook, importé dans le test une fois le chargeur en place.
let useWorkspace;

/** Nouvel espace monté sur une adresse : états, routeur et confirmations remis à zéro. */
function open(user, section, month) {
  path = `/${user.role}/${section}/${month}`;
  replacements.length = 0;
  values = [];
  pushes = [];
  asked = [];
  answer = true;
  pending = false;
  const render = () => {
    cursor = 0;
    return useWorkspace(user, section, month);
  };
  return render;
}

test('Navigation de l’espace : une seule fonction, garde puis nouvelle adresse', async (t) => {
  try {
    ({ useWorkspace } = await import('../src/hooks/useWorkspace.js'));

    await t.test('Changer de mois garde la section, sans défilement', () => {
      const render = open(ADMIN, 'equipe', '2026-12');
      render().changeMonth(1);
      render().changeMonth(-1);
      assert.deepEqual(pushes, [
        ['/admin/equipe/2027-01', { scroll: false }],
        ['/admin/equipe/2026-11', { scroll: false }],
      ]);
      assert.equal(asked.length, 0);
    });

    await t.test('Navigation en cours : écran en chargement, contrôles désactivés', () => {
      const render = open(ADMIN, 'planning', '2026-12');
      render();
      // 2e état du premier hook appelé (usePlanning) : chargement du mois terminé.
      values[1] = false;
      assert.equal(render().loading, false);
      pending = true;
      assert.equal(render().loading, true);
    });

    await t.test('Changer de section garde le mois', () => {
      const admin = open(ADMIN, 'planning', '2026-12');
      admin().setTab('equipe');
      assert.deepEqual(pushes, [['/admin/equipe/2026-12', { scroll: false }]]);

      const participant = open(PARTICIPANT, 'disponibilites', '2026-11');
      participant().setTab('planning');
      participant().navigate({ month: '2027-01' });
      assert.deepEqual(pushes, [
        ['/participant/planning/2026-11', { scroll: false }],
        ['/participant/disponibilites/2027-01', { scroll: false }],
      ]);
      assert.equal(asked.length, 0);
    });

    await t.test('« Aujourd’hui » : mois courant à l’heure d’Ottawa, même section', (t) => {
      t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-01T03:00:00Z') });
      const render = open(PARTICIPANT, 'planning', '2027-03');
      render().resetToday();
      assert.deepEqual(pushes, [['/participant/planning/2026-11', { scroll: false }]]);
    });

    await t.test('Adresse inchangée : ni confirmation ni entrée d’historique', () => {
      const render = open(PARTICIPANT, 'disponibilites', '2026-12');
      render().declaration.toggle('2026-12-03');
      render().setTab('disponibilites');
      render().navigate({ section: 'disponibilites', month: '2026-12' });
      assert.deepEqual(pushes, []);
      assert.equal(asked.length, 0);
    });

    await t.test('Déclaration modifiée et confirmation refusée : adresse inchangée', (t) => {
      t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-18T17:00:00Z') });
      const render = open(PARTICIPANT, 'disponibilites', '2027-02');
      render().declaration.toggle('2027-02-03');
      assert.equal(render().declaration.dirty, true);
      answer = false;
      render().changeMonth(1);
      render().setTab('planning');
      render().resetToday();
      assert.deepEqual(pushes, []);
      assert.equal(asked.length, 3);
      assert.match(asked[0], /non enregistrées seront perdues/);
      // Confirmation acceptée : la navigation a lieu.
      answer = true;
      render().setTab('planning');
      assert.deepEqual(pushes, [['/participant/planning/2027-02', { scroll: false }]]);
      assert.equal(asked.length, 4);
    });

    await t.test('La déconnexion volontaire demande confirmation et ne propose aucun retour', async (t) => {
      const render = open(PARTICIPANT, 'disponibilites', '2027-02');
      const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ loggedOut: true }));
      render().declaration.toggle('2027-02-03');
      answer = false;
      render().signOut();
      assert.equal(request.mock.callCount(), 0);
      answer = true;
      render().signOut();
      await new Promise(setImmediate);
      assert.equal(asked.length, 2);
      assert.equal(request.mock.callCount(), 1);
      assert.equal(request.mock.calls[0].arguments[0], '/api/auth/logout');
      assert.deepEqual(replacements, ['/connexion']);
    });
  } finally {
    loader.deregister();
    delete globalThis.workspaceHookRuntime;
    delete globalThis.workspaceRouter;
    delete globalThis.window;
  }
});
