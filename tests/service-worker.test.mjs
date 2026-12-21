/**
 * Service worker public/sw.js, exécuté tel quel dans Node (vm) avec un faux « self » : seulement deux
 * gestionnaires, affichage d'un message push { title, body, url, tag }, et ouverture de son adresse au
 * toucher, limitée aux chemins internes (sinon /espace).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const ORIGIN = 'https://planning.example.org';

/** Charge sw.js avec un faux self ; windows = fenêtres contrôlées déjà ouvertes. */
async function worker(windows = []) {
  const listeners = {};
  const shown = [];
  const opened = [];
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
    registration: { showNotification: async (title, options) => shown.push({ title, options }) },
    clients: {
      matchAll: async (query) => (query?.type === 'window' ? windows : []),
      openWindow: async (url) => opened.push(url),
    },
  };
  vm.runInNewContext(await readFile('public/sw.js', 'utf8'), { self, URL });
  /** Déclenche un événement et attend sa promesse waitUntil. */
  async function dispatch(type, event) {
    let pending;
    listeners[type]({ ...event, waitUntil: (promise) => (pending = promise) });
    await pending;
  }
  return { listeners, shown, opened, dispatch };
}

/** Toucher d'une notification dont le contenu donne cette adresse ; renvoie l'adresse ouverte. */
async function open(url) {
  const sw = await worker();
  let closed = false;
  await sw.dispatch('notificationclick', { notification: { data: { url }, close: () => (closed = true) } });
  assert.ok(closed);
  return sw.opened;
}

test('Service worker : seulement push et notificationclick (ni fetch, ni cache, ni install/activate)', async () => {
  assert.deepEqual(Object.keys((await worker()).listeners).sort(), ['notificationclick', 'push']);
});

test('Push : titre, texte, icône, tag et adresse gardée', async () => {
  const sw = await worker();
  const message = {
    type: 'publication',
    title: 'Planning publié',
    body: 'Le planning de décembre est disponible.',
    url: '/participant/planning/2026-12',
    tag: 'publication:2026-12',
  };
  await sw.dispatch('push', { data: { json: () => message } });
  assert.deepEqual(JSON.parse(JSON.stringify(sw.shown)), [
    {
      title: 'Planning publié',
      options: {
        body: 'Le planning de décembre est disponible.',
        icon: '/icone-notif.png',
        lang: 'fr',
        data: { url: '/participant/planning/2026-12' },
        tag: 'publication:2026-12',
      },
    },
  ]);
});

test('Push illisible ou vide : une notification est tout de même affichée', async () => {
  for (const data of [null, { json: () => JSON.parse('{') }]) {
    const sw = await worker();
    await sw.dispatch('push', { data });
    assert.equal(sw.shown.length, 1);
    assert.equal(sw.shown[0].title, 'Planning Serein');
    assert.equal(sw.shown[0].options.body, '');
    assert.equal(sw.shown[0].options.tag, undefined);
  }
});

test('Toucher : ouvre le chemin interne reçu, sinon /espace', async () => {
  assert.deepEqual(await open('/participant/planning/2026-12'), [`${ORIGIN}/participant/planning/2026-12`]);
  assert.deepEqual(await open('/admin/planning/2026-12'), [`${ORIGIN}/admin/planning/2026-12`]);
  // Adresse d'un autre site, relative au protocole, détournée par « \ », absente ou d'un autre type.
  for (const url of [
    'https://autre.example/x',
    '//autre.example/x',
    '/\\autre.example/x',
    'espace',
    '',
    undefined,
    42,
  ]) {
    assert.deepEqual(await open(url), [`${ORIGIN}/espace`], String(url));
  }
});

test('Toucher avec une fenêtre ouverte : elle passe au premier plan puis va à l’adresse', async () => {
  const calls = [];
  const client = {
    url: `${ORIGIN}/participant/disponibilites/2026-12`,
    focus: async () => (calls.push('focus'), client),
    navigate: async (url) => (calls.push(['navigate', url]), client),
  };
  const sw = await worker([client]);
  const notification = { data: { url: '/participant/planning/2026-12' }, close() {} };
  await sw.dispatch('notificationclick', { notification });
  assert.deepEqual(calls, ['focus', ['navigate', `${ORIGIN}/participant/planning/2026-12`]]);
  assert.deepEqual(sw.opened, []);
  // Déjà à la bonne adresse : premier plan seulement.
  calls.length = 0;
  client.url = `${ORIGIN}/participant/planning/2026-12`;
  await sw.dispatch('notificationclick', { notification });
  assert.deepEqual(calls, ['focus']);
});
