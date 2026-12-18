/**
 * Tests du vrai magasin installPrompt.js et du vrai hook useInstallPrompt sans navigateur :
 * React, window et navigator sont remplacés (modèle de planning-hooks.test.mjs).
 * Chaque ligne de la matrice du plan d'installation est rejouée, puis le magasin est remis à zéro.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as store from '../src/hooks/installPrompt.js';

let values = [];
let cursor = 0;
let effects = [];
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
  // Les effets sont gardés ; mount() les exécute une fois, comme au montage (dépendances []).
  useEffect(effect) {
    effects.push(effect);
  },
};
globalThis.installHookRuntime = runtime;
const react = `data:text/javascript,${encodeURIComponent(
  'export const { useState, useEffect } = globalThis.installHookRuntime;',
)}`;
const loader = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react' && /\/src\/hooks\/useInstallPrompt\.js$/.test(context.parentURL ?? '')) {
      return { url: react, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const UA = {
  android:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
};
const EMPTY = { prompt: null, hidden: false, installed: false };

/**
 * Nouveau chargement de page : faux window (avec son faux navigator) dans globalThis.window,
 * puis capture démarrée comme par InstallPromptCapture dans le layout racine.
 * @param storage Map partagée entre deux chargements d'une même visite (sessionStorage)
 */
function visit({ userAgent, displayStandalone = false, standalone, storage = new Map() }) {
  const listeners = {};
  const win = {
    navigator: { userAgent, standalone },
    matchMedia: (query) => ({ matches: displayStandalone && query === '(display-mode: standalone)' }),
    addEventListener(type, listener) {
      (listeners[type] ??= new Set()).add(listener);
    },
    removeEventListener(type, listener) {
      listeners[type]?.delete(listener);
    },
    sessionStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
    },
    /** Émet un événement du navigateur vers les écouteurs enregistrés. */
    dispatch(type, event = {}) {
      for (const listener of listeners[type] ?? []) listener(event);
    },
    count: (type) => listeners[type]?.size ?? 0,
  };
  globalThis.window = win;
  win.stop = store.startInstallCapture(win);
  return win;
}

/** Faux événement beforeinstallprompt : compte les appels à preventDefault() et prompt(). */
function promptEvent() {
  const event = { prevented: 0, prompts: 0, preventDefault: () => event.prevented++ };
  event.prompt = async () => event.prompts++;
  return event;
}

let hook;
/** Rejoue le hook avec les états issus de ses actions précédentes. */
function render() {
  cursor = 0;
  return hook();
}
/** Premier rendu puis exécution des effets (montage) ; renvoie le démontage et le modèle. */
function mount() {
  values = [];
  effects = [];
  render();
  const cleanups = effects.map((effect) => effect()).filter(Boolean);
  return { unmount: () => cleanups.forEach((cleanup) => cleanup()), model: render() };
}
/** Fin de cas : démontage, arrêt de la capture, magasin vide et sans écouteur. */
function finish(win, unmount = () => {}) {
  unmount();
  win.stop();
  assert.deepEqual(store.getInstallState(), EMPTY);
  assert.equal(win.count('beforeinstallprompt') + win.count('appinstalled'), 0);
}

test('Aide à l’installation : magasin et hook, matrice du plan', async (t) => {
  try {
    ({ useInstallPrompt: hook } = await import('../src/hooks/useInstallPrompt.js'));

    await t.test('Rendu serveur : rien, et window n’est pas lu avant le montage', () => {
      delete globalThis.window;
      values = [];
      effects = [];
      assert.equal(render().mode, 'none');
      assert.deepEqual(store.getInstallState(), EMPTY);
    });

    await t.test('Android, invite disponible : un seul prompt(), retour si réémise', async () => {
      const win = visit({ userAgent: UA.android });
      const { model, unmount } = mount();
      assert.equal(model.mode, 'none');
      const first = promptEvent();
      win.dispatch('beforeinstallprompt', first);
      assert.equal(first.prevented, 1);
      const shown = render();
      assert.equal(shown.mode, 'button');
      await shown.install();
      await shown.install();
      assert.equal(first.prompts, 1);
      assert.equal(render().mode, 'none');
      // Le navigateur réémet l'événement : le bouton revient avec la nouvelle invite.
      const second = promptEvent();
      win.dispatch('beforeinstallprompt', second);
      const again = render();
      assert.equal(again.mode, 'button');
      await again.install();
      assert.equal(second.prompts, 1);
      assert.equal(first.prompts, 1);
      finish(win, unmount);
    });

    await t.test('Invite émise avant le montage (navigation client) : bouton dès le montage', async () => {
      const win = visit({ userAgent: UA.android });
      // Accueil ou connexion : l'encart n'est pas encore monté quand Chrome émet l'événement.
      const early = promptEvent();
      win.dispatch('beforeinstallprompt', early);
      assert.equal(early.prevented, 1);
      const { model, unmount } = mount();
      assert.equal(model.mode, 'button');
      await model.install();
      assert.equal(early.prompts, 1);
      assert.equal(render().mode, 'none');
      finish(win, unmount);
    });

    await t.test('Installation acceptée : appinstalled masque l’encart', () => {
      const win = visit({ userAgent: UA.android });
      const { unmount } = mount();
      win.dispatch('beforeinstallprompt', promptEvent());
      assert.equal(render().mode, 'button');
      win.dispatch('appinstalled');
      assert.equal(render().mode, 'none');
      assert.equal(store.getInstallState().installed, true);
      // Un événement tardif n'est ni intercepté ni affiché : l'application est déjà installée.
      const late = promptEvent();
      win.dispatch('beforeinstallprompt', late);
      assert.equal(late.prevented, 0);
      assert.equal(render().mode, 'none');
      finish(win, unmount);
    });

    await t.test('iPhone dans le navigateur : étapes du menu Partager', () => {
      const win = visit({ userAgent: UA.iphone, standalone: false });
      const { model, unmount } = mount();
      assert.equal(model.mode, 'iphone');
      assert.equal(win.count('beforeinstallprompt'), 0);
      finish(win, unmount);
    });

    await t.test('Application installée : rien, même si l’événement arrive', () => {
      const android = visit({ userAgent: UA.android, displayStandalone: true });
      const first = mount();
      const event = promptEvent();
      android.dispatch('beforeinstallprompt', event);
      assert.equal(render().mode, 'none');
      assert.equal(event.prevented, 0);
      assert.equal(android.count('beforeinstallprompt'), 0);
      finish(android, first.unmount);
      const iphone = visit({ userAgent: UA.iphone, standalone: true });
      const second = mount();
      assert.equal(second.model.mode, 'none');
      finish(iphone, second.unmount);
    });

    await t.test('Ordinateur : rien, avec ou sans événement, page inchangée', () => {
      for (const userAgent of [UA.windows, UA.mac]) {
        const win = visit({ userAgent });
        const { model, unmount } = mount();
        assert.equal(model.mode, 'none');
        const event = promptEvent();
        win.dispatch('beforeinstallprompt', event);
        assert.equal(render().mode, 'none');
        // L'invite native du navigateur n'est pas interceptée : aucun écouteur posé.
        assert.equal(event.prevented, 0);
        assert.equal(win.count('beforeinstallprompt'), 0);
        finish(win, unmount);
      }
    });

    await t.test('Android sans événement : rien', () => {
      const win = visit({ userAgent: UA.android });
      const { model, unmount } = mount();
      assert.equal(model.mode, 'none');
      assert.equal(render().mode, 'none');
      finish(win, unmount);
    });

    await t.test('Masquage (×) : pour la visite en cours, retour à la visite suivante', () => {
      const storage = new Map();
      const first = visit({ userAgent: UA.iphone, storage });
      const shown = mount();
      shown.model.dismiss();
      assert.equal(render().mode, 'none');
      finish(first, shown.unmount);
      // Même visite (rechargement, sessionStorage conservé) : toujours masqué.
      const reload = visit({ userAgent: UA.iphone, storage });
      const again = mount();
      assert.equal(again.model.mode, 'none');
      finish(reload, again.unmount);
      // Visite suivante : nouveau sessionStorage, l'encart revient.
      const next = visit({ userAgent: UA.iphone });
      const back = mount();
      assert.equal(back.model.mode, 'iphone');
      finish(next, back.unmount);
    });

    await t.test('Masquage sur Android : nouvelle invite ni interceptée ni affichée', () => {
      const storage = new Map();
      const win = visit({ userAgent: UA.android, storage });
      const { unmount } = mount();
      win.dispatch('beforeinstallprompt', promptEvent());
      render().dismiss();
      assert.equal(render().mode, 'none');
      assert.equal(store.dismissedThisVisit(win), true);
      const later = promptEvent();
      win.dispatch('beforeinstallprompt', later);
      assert.equal(later.prevented, 0);
      assert.equal(render().mode, 'none');
      finish(win, unmount);
      // Rechargement de la même visite : la capture relit le masquage et n'intercepte rien.
      const reload = visit({ userAgent: UA.android, storage });
      const event = promptEvent();
      reload.dispatch('beforeinstallprompt', event);
      assert.equal(event.prevented, 0);
      assert.equal(mount().model.mode, 'none');
      finish(reload);
    });

    await t.test('Magasin : capture idempotente, invite rendue une fois, remise à zéro', () => {
      const win = visit({ userAgent: UA.android });
      assert.equal(store.startInstallCapture(win), win.stop);
      assert.equal(win.count('beforeinstallprompt'), 1);
      assert.equal(win.count('appinstalled'), 1);
      let calls = 0;
      const unsubscribe = store.subscribe(() => calls++);
      const event = promptEvent();
      win.dispatch('beforeinstallprompt', event);
      assert.equal(store.getInstallState().prompt, event);
      assert.equal(store.takePrompt(), event);
      assert.equal(store.takePrompt(), null);
      store.markHidden();
      assert.equal(store.getInstallState().hidden, true);
      assert.equal(calls, 3);
      unsubscribe();
      finish(win);
      assert.equal(calls, 3);
      // Après l'arrêt, une nouvelle capture repart d'un état vide et intercepte à nouveau.
      const next = visit({ userAgent: UA.android });
      const fresh = promptEvent();
      next.dispatch('beforeinstallprompt', fresh);
      assert.equal(fresh.prevented, 1);
      finish(next);
    });
  } finally {
    loader.deregister();
    delete globalThis.installHookRuntime;
    delete globalThis.window;
  }
});
