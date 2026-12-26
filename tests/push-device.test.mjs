/**
 * Notifications côté navigateur : pushDevice.js, usePushSubscription.js et usePlanning.js restent ceux du
 * projet ; React, le routeur, window, navigator, le service worker et fetch sont remplacés par le banc
 * tests/helpers/push-browser.mjs. Lignes de la matrice : activation (permission demandée avant toute
 * attente), permission refusée, rapprochement sans création, désactivation, « Plus tard » et déconnexion.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENDPOINT,
  KEY,
  NEW_ENDPOINT,
  device,
  mount,
  network,
  redirects,
  render,
  reset,
  restore,
} from './helpers/push-browser.mjs';

test('Notifications côté navigateur : activation, rapprochement, désactivation, déconnexion', async (t) => {
  try {
    const { usePushSubscription } = await import('../src/hooks/usePushSubscription.js');
    const { usePlanning } = await import('../src/hooks/usePlanning.js');
    const { forgetDevice } = await import('../src/hooks/pushDevice.js');
    let accounts = 0;
    // Un compte neuf par étape : le rapprochement gardé pour un compte ne déborde pas sur la suivante.
    const account = () => ({ id: `compte-${++accounts}`, role: 'participant' });
    t.beforeEach(() => {
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = KEY;
      reset();
    });

    await t.test('Sans clé : ni interface, ni service worker, ni requête', async (t) => {
      delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      const { log } = device({ subscribed: ENDPOINT });
      const request = network(t, log);
      const user = account();
      const model = await mount(() => usePushSubscription(user));
      assert.equal(model.available, false);
      assert.equal(model.offer, false);
      assert.deepEqual(log, []);
      assert.equal(request.mock.callCount(), 0);
    });

    await t.test(
      'Navigateur non abonné : aucune requête, carte proposée ; « Plus tard » vaut pour ce compte',
      async (t) => {
        const { log, storage } = device();
        network(t, log);
        const user = account();
        const hook = () => usePushSubscription(user);
        let model = await mount(hook);
        assert.deepEqual(log, [['register', '/sw.js', '/']]);
        assert.deepEqual([model.available, model.status, model.offer], [true, 'inactive', true]);
        model.dismissOffer();
        assert.equal(render(hook).offer, false);
        assert.deepEqual([...storage.values()], ['1']);
        // Changement de section ou de mois (Workspace remonté) : la carte ne revient pas.
        assert.equal((await mount(hook)).offer, false);
        // Un autre compte sur le même appareil la voit.
        const other = account();
        assert.equal((await mount(() => usePushSubscription(other))).offer, true);
        // Hors de l'application installée : jamais de carte, mais le réglage reste disponible.
        device({ installed: false });
        const tab = await mount(() => usePushSubscription(account()));
        assert.deepEqual([tab.status, tab.offer], ['inactive', false]);
      },
    );

    await t.test(
      'Rapprochement : endpoint envoyé, jamais de création ; un autre compte retiré propose la carte',
      async (t) => {
        const { log, storage } = device({ subscribed: ENDPOINT });
        const request = network(t, log, () => Response.json({ active: false, replaced: true }));
        const user = account();
        // Même un compte qui avait choisi « Plus tard » se voit proposer l'activation.
        storage.set(`planning-serein:notifications-plus-tard:${user.id}`, '1');
        const hook = () => usePushSubscription(user);
        const model = await mount(hook);
        assert.deepEqual(log, [
          ['register', '/sw.js', '/'],
          ['fetch', 'POST', '/api/push/subscription/check', { endpoint: ENDPOINT }],
        ]);
        assert.deepEqual([model.status, model.offer], ['inactive', true]);
        // Une seule vérification par chargement : la navigation garde le résultat, carte comprise.
        assert.equal((await mount(hook)).offer, true);
        assert.equal(request.mock.callCount(), 1);
        // Ligne du compte connecté : activées, pas de carte.
        network(t, log, () => Response.json({ active: true }));
        const mine = await mount(() => usePushSubscription(account()));
        assert.deepEqual([mine.status, mine.offer], ['active', false]);
        assert.ok(log.every(([kind, , url]) => kind !== 'fetch' || url === '/api/push/subscription/check'));
      },
    );

    await t.test(
      'Activation au toucher : permission demandée avant toute attente, puis abonnement et ligne',
      async (t) => {
        const { log } = device();
        network(t, log, () => Response.json({ active: true }));
        const user = account();
        const hook = () => usePushSubscription(user);
        const model = await mount(hook);
        const before = log.length;
        const pending = model.enable();
        // Exigence iPhone : la demande part pendant le toucher, avant la moindre attente.
        assert.deepEqual(log.slice(before), [['permission']]);
        assert.equal(render(hook).busy, true);
        await pending;
        assert.deepEqual(log.slice(before), [
          ['permission'],
          ['register', '/sw.js', '/'],
          ['subscribe', true, 65],
          [
            'fetch',
            'POST',
            '/api/push/subscription',
            { endpoint: NEW_ENDPOINT, expirationTime: null, keys: { p256dh: 'cle', auth: 'secret' } },
          ],
        ]);
        const after = render(hook);
        assert.deepEqual([after.status, after.offer, after.busy, after.error], ['active', false, false, '']);
      },
    );

    await t.test(
      'Permission refusée : rien n’est abonné ni écrit, « bloquées », rien n’est bloqué',
      async (t) => {
        const { log } = device({ answer: 'denied' });
        network(t, log);
        const user = account();
        const hook = () => usePushSubscription(user);
        await (await mount(hook)).enable();
        assert.deepEqual(log, [['register', '/sw.js', '/'], ['permission']]);
        const model = render(hook);
        assert.deepEqual([model.status, model.offer, model.error], ['denied', false, '']);
      },
    );

    await t.test(
      'Désactivation : ligne supprimée puis désabonnement ; en cas d’erreur, état inchangé',
      async (t) => {
        // Application installée : après la désactivation, la carte de première ouverture ne revient pas.
        const { log, storage } = device({ subscribed: ENDPOINT, permission: 'granted' });
        let failing = true;
        network(t, log, (url, method) => {
          if (method === 'DELETE' && failing)
            return Response.json({ error: 'Erreur serveur' }, { status: 500 });
          return Response.json({ active: method !== 'DELETE' });
        });
        const user = account();
        const hook = () => usePushSubscription(user);
        await (await mount(hook)).disable();
        let model = render(hook);
        assert.deepEqual([model.status, model.error], ['active', 'Erreur serveur']);
        assert.ok(!log.some(([kind]) => kind === 'unsubscribe'));
        assert.equal(storage.size, 0);
        failing = false;
        const before = log.length;
        await model.disable();
        assert.deepEqual(log.slice(before), [
          ['register', '/sw.js', '/'],
          ['fetch', 'DELETE', '/api/push/subscription', { endpoint: ENDPOINT }],
          ['unsubscribe', ENDPOINT],
        ]);
        model = render(hook);
        assert.deepEqual([model.status, model.offer, model.error], ['inactive', false, '']);
        assert.deepEqual([...storage.values()], ['1']);
        // Changement de section ou de mois : toujours pas de carte.
        assert.equal((await mount(hook)).offer, false);
      },
    );

    await t.test(
      'Déconnexion : la ligne puis l’abonnement sont supprimés ; un échec ne bloque jamais',
      async (t) => {
        // Ordre : suppression de la ligne, puis désabonnement du navigateur.
        let { log } = device({ subscribed: ENDPOINT });
        network(t, log);
        await forgetDevice();
        assert.deepEqual(log, [
          ['fetch', 'DELETE', '/api/push/subscription', { endpoint: ENDPOINT }],
          ['unsubscribe', ENDPOINT],
        ]);
        // Réseau coupé, ou session expirée (401) : le navigateur est tout de même désabonné, sans redirection.
        for (const failure of [
          () => Promise.reject(new TypeError('Failed to fetch')),
          () => Response.json({ error: 'Veuillez vous connecter.' }, { status: 401 }),
        ]) {
          ({ log } = device({ subscribed: ENDPOINT }));
          network(t, log, failure);
          await forgetDevice();
          assert.deepEqual(log.at(-1), ['unsubscribe', ENDPOINT]);
        }
        assert.deepEqual(redirects, []);
        // Navigateur non abonné, ou sans service worker : rien n'est demandé au serveur.
        ({ log } = device());
        const request = network(t, log);
        await forgetDevice();
        Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
        await forgetDevice();
        assert.equal(request.mock.callCount(), 0);

        // Depuis l'espace : l'appareil est oublié, puis la déconnexion a lieu même si la suppression échoue.
        ({ log } = device({ subscribed: ENDPOINT }));
        network(t, log, (url) =>
          url === '/api/auth/logout'
            ? Response.json({ loggedOut: true })
            : Response.json({ error: 'Veuillez vous connecter.' }, { status: 401 }),
        );
        reset();
        await render(() => usePlanning('2026-12', account())).logout();
        assert.deepEqual(
          log.map(([kind, method, url]) => [kind, method, url].filter(Boolean).join(' ')),
          ['fetch DELETE /api/push/subscription', `unsubscribe ${ENDPOINT}`, 'fetch POST /api/auth/logout'],
        );
        assert.deepEqual(redirects, ['/connexion']);
      },
    );

    await t.test('Déconnexion : un navigateur qui ne répond pas ne la retient que 5 secondes', async (t) => {
      const silent = { serviceWorker: { getRegistration: () => new Promise(() => {}) } };
      Object.defineProperty(globalThis, 'navigator', { value: silent, configurable: true, writable: true });
      t.mock.timers.enable({ apis: ['setTimeout'] });
      let done = false;
      const forgotten = forgetDevice().then(() => (done = true));
      t.mock.timers.tick(4999);
      await Promise.resolve();
      assert.equal(done, false);
      t.mock.timers.tick(1);
      await forgotten;
      assert.equal(done, true);
    });
  } finally {
    restore();
  }
});
