/**
 * Banc d'essai des notifications côté navigateur, sans navigateur (modèle de planning-hooks.test.mjs) :
 * React et le routeur sont remplacés pour les hooks de src/hooks, puis window, navigator, le service worker
 * et fetch par un faux appareil Android installé. Utilisé par tests/push-device.test.mjs.
 * À importer avant les hooks : le chargeur doit être en place quand ils sont chargés.
 */
import { registerHooks } from 'node:module';
import { generateKeyPairSync } from 'node:crypto';

let values = [];
let cursor = 0;
let effects = [];
// Adresses demandées au routeur (router.replace), dans l'ordre.
export let redirects = [];
const runtime = {
  usePathname: () => '/participant/planning/2026-12',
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
  // Les effets sont gardés ; mount() les exécute une fois, comme au montage.
  useEffect(effect) {
    effects.push(effect);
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
globalThis.pushHookRuntime = runtime;
const moduleUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
const react = moduleUrl(
  'export const { useState, useEffect, useCallback, useRef, useSyncExternalStore } = globalThis.pushHookRuntime;',
);
const router = moduleUrl('export const { useRouter, usePathname } = globalThis.pushHookRuntime;');
const loader = registerHooks({
  resolve(specifier, context, next) {
    if (/\/src\/hooks\/use\w+\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: react, shortCircuit: true };
      if (specifier === 'next/navigation') return { url: router, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

// Clé publique VAPID réelle (65 octets, base64url), comme celle de npm run vapid:keys.
const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
export const KEY = publicKey.export({ type: 'spki', format: 'der' }).subarray(-65).toString('base64url');
export const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/appareil';
export const NEW_ENDPOINT = 'https://fcm.googleapis.com/fcm/send/nouveau';
const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

/**
 * Faux appareil Android installé : service worker, PushManager, Notification et localStorage.
 * log garde, dans l'ordre, chaque appel au navigateur et au réseau.
 */
export function device({
  subscribed = null,
  permission = 'default',
  answer = 'granted',
  installed = true,
} = {}) {
  const log = [];
  const storage = new Map();
  const subscription = (endpoint) => ({
    endpoint,
    options: { applicationServerKey: null },
    toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: 'cle', auth: 'secret' } }),
    unsubscribe: async () => log.push(['unsubscribe', endpoint]),
  });
  const state = { current: subscribed && subscription(subscribed) };
  const registration = {
    pushManager: {
      getSubscription: async () => state.current,
      subscribe: async (options) => {
        log.push(['subscribe', options.userVisibleOnly, [...options.applicationServerKey].length]);
        state.current = subscription(NEW_ENDPOINT);
        return state.current;
      },
    },
  };
  const navigator = {
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0.0.0 Mobile Safari/537.36',
    serviceWorker: {
      register: async (url, options) => {
        log.push(['register', url, options.scope]);
        return registration;
      },
      ready: Promise.resolve(registration),
      getRegistration: async () => registration,
    },
  };
  const Notification = {
    permission,
    requestPermission: () => {
      log.push(['permission']);
      Notification.permission = answer;
      return Promise.resolve(answer);
    },
  };
  globalThis.window = {
    navigator,
    Notification,
    PushManager: class {},
    matchMedia: (query) => ({ matches: installed && query === '(display-mode: standalone)' }),
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  };
  Object.defineProperty(globalThis, 'navigator', { value: navigator, configurable: true, writable: true });
  return { log, storage, state };
}

/** fetch remplacé : chaque appel est noté dans log ; answer(url, method) donne la réponse. */
export function network(t, log, answer = () => Response.json({})) {
  return t.mock.method(globalThis, 'fetch', async (url, options) => {
    log.push(['fetch', options.method, url, JSON.parse(options.body)]);
    return answer(url, options.method);
  });
}

/** Laisse passer les promesses en cours (service worker, fetch, lecture du JSON). */
export async function settle() {
  for (let round = 0; round < 10; round++) await new Promise(setImmediate);
}

/** Rejoue un hook avec les états issus de ses actions précédentes. */
export function render(hook) {
  cursor = 0;
  return hook();
}

/** Nouveau montage : états remis à zéro, effets exécutés, promesses terminées. */
export async function mount(hook) {
  values = [];
  effects = [];
  render(hook);
  for (const effect of effects.splice(0)) effect();
  await settle();
  return render(hook);
}

/** Nouvelle étape : aucune redirection notée, états des hooks remis à zéro. */
export function reset() {
  redirects = [];
  values = [];
}

/** Fin des tests : chargeur retiré, window, navigator et clé de notification rendus à Node. */
export function restore() {
  loader.deregister();
  delete globalThis.window;
  delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor);
}
