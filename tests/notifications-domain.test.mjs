/**
 * Tests purs des notifications de l'appareil (src/domain/notifications.js) : clé VAPID décodée pour
 * pushManager.subscribe, état du réglage (R11) et carte de première ouverture (R10), ligne par ligne
 * de la matrice du plan (permission refusée, non pris en charge, iPhone, carte hors application installée…).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { applicationServerKey, notificationView } from '../src/domain/notifications.js';

// Appareil ordinaire : application installée, pris en charge, permission jamais demandée, non abonné.
const BASE = {
  supported: true,
  iphone: false,
  permission: 'default',
  active: false,
  installed: true,
  dismissed: false,
  replaced: false,
};
const view = (patch) => notificationView({ ...BASE, ...patch });

test('Clé publique VAPID : base64url sans remplissage → 65 octets, comme la génère npm run vapid:keys', () => {
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const raw = publicKey.export({ type: 'spki', format: 'der' }).subarray(-65);
  const key = applicationServerKey(raw.toString('base64url'));
  assert.ok(key instanceof Uint8Array);
  assert.equal(key.length, 65);
  assert.equal(key[0], 4);
  assert.deepEqual(Buffer.from(key), raw);
  // Caractères propres au base64url (- et _) et longueurs sans remplissage.
  assert.deepEqual([...applicationServerKey('-_8')], [0xfb, 0xff]);
  assert.deepEqual([...applicationServerKey('AQID')], [1, 2, 3]);
});

test('Réglage : activées, désactivées, puis vérification en cours', () => {
  assert.deepEqual(view({ active: true }), { status: 'active', offer: false });
  assert.equal(view({ active: false }).status, 'inactive');
  // Permission déjà accordée mais aucune ligne (autre compte déconnecté) : l'activation reste possible.
  assert.equal(view({ active: false, permission: 'granted' }).status, 'inactive');
  // Rapprochement pas terminé : ni interrupteur ni carte.
  assert.deepEqual(view({ active: null }), { status: 'checking', offer: false });
  assert.deepEqual(view({ active: undefined }), { status: 'checking', offer: false });
});

test('Permission refusée : « bloquées », sans bouton ni carte, quel que soit l’abonnement', () => {
  for (const active of [true, false, null]) {
    assert.deepEqual(view({ permission: 'denied', active }), { status: 'denied', offer: false });
  }
});

test('Non pris en charge : explication, et sur iPhone hors application installée, invitation à installer', () => {
  assert.deepEqual(view({ supported: false, installed: false }), { status: 'unsupported', offer: false });
  assert.deepEqual(view({ supported: false, iphone: true, installed: false }), {
    status: 'install',
    offer: false,
  });
  // iPhone installé mais trop ancien (iOS sans Web Push) : rien à installer de plus.
  assert.equal(view({ supported: false, iphone: true, installed: true }).status, 'unsupported');
  // Pris en charge : la plateforme ne change rien (ordinateur compris).
  assert.equal(view({ iphone: true }).status, 'inactive');
});

test('Carte : première ouverture de l’application installée seulement, jusqu’à « Plus tard »', () => {
  assert.equal(view({}).offer, true);
  assert.equal(view({ permission: 'granted' }).offer, true);
  // Jamais hors de l'application installée, même après le retrait de l'abonnement d'un autre compte.
  assert.equal(view({ installed: false }).offer, false);
  assert.equal(view({ installed: false, replaced: true }).offer, false);
  // « Plus tard » : la carte ne revient pas pour ce compte sur cet appareil.
  assert.equal(view({ dismissed: true }).offer, false);
  // Déjà abonné, en vérification, bloqué ou non pris en charge : pas de carte.
  assert.equal(view({ active: true }).offer, false);
  assert.equal(view({ active: null }).offer, false);
  assert.equal(view({ permission: 'denied', replaced: true }).offer, false);
  assert.equal(view({ supported: false }).offer, false);
});

test('Carte : proposée de nouveau quand l’abonnement d’un autre compte vient d’être retiré', () => {
  assert.equal(view({ replaced: true }).offer, true);
  assert.equal(view({ replaced: true, dismissed: true }).offer, true);
  assert.equal(view({ replaced: true, active: true }).offer, false);
});
