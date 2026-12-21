/**
 * Abonnements aux notifications (R10, R11, R17, AD-4) : vraies routes /api/push et vraies requêtes Prisma
 * sur un PostgreSQL embarqué (PGlite). Une étape par ligne serveur de la matrice du plan ; les lignes
 * propres au navigateur (déconnexion, permission, prise en charge) sont dans push-device.test.mjs
 * et notifications-domain.test.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes, randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { planningDb } from './helpers/planning-db.mjs';
import { sha256, hashPassword } from '../src/lib/crypto.js';

const INVALID = 'Abonnement aux notifications invalide.';
const ROUTE = '/api/push/subscription';
// Réponses attendues, toujours sans cache : refus (400), session absente ou expirée (401), succès.
const REFUSED = { status: 400, data: { error: INVALID }, cache: 'no-store' };
const SIGNED_OUT = { status: 401, data: { error: 'Veuillez vous connecter.' }, cache: 'no-store' };
const ok = (data) => ({ status: 200, data, cache: 'no-store' });

/** Appelle une route comme le navigateur ; raw = corps brut (JSON illisible), params = segments dynamiques. */
async function call(handler, { method = 'POST', url = '/api', body, raw, token, params = {} } = {}) {
  // Sans jeton, aucun cookie n'est envoyé (session absente).
  const headers = {
    'content-type': 'application/json',
    ...(token && { cookie: `planning_session=${token}` }),
  };
  const content = raw ?? (body === undefined ? undefined : JSON.stringify(body));
  const request = new NextRequest('http://localhost' + url, { method, headers, body: content });
  const response = await handler(request, { params: Promise.resolve(params) });
  const cache = response.headers.get('cache-control');
  return { status: response.status, data: await response.json(), cache };
}

/** Abonnement plausible (PushSubscription.toJSON()) : clé P-256 de 65 octets et secret de 16 octets. */
function browserSubscription(host = 'fcm.googleapis.com') {
  return {
    endpoint: `https://${host}/push/${randomUUID()}`,
    expirationTime: null,
    keys: {
      p256dh: createECDH('prime256v1').generateKeys('base64url'),
      auth: randomBytes(16).toString('base64url'),
    },
  };
}

test('Abonnements aux notifications : activation, rapprochement, désactivation', async (t) => {
  const db = await planningDb();
  try {
    const { prisma, team } = db;
    const { POST, DELETE } = await import('../src/app/api/push/subscription/route.js');
    const check = (await import('../src/app/api/push/subscription/check/route.js')).POST;

    // A et B : deux comptes qui se succèdent sur un même appareil (participant et administrateur : tous rôles).
    const { participant: A, admin: B } = await team();
    const activate = (who, body, raw) => call(POST, { url: ROUTE, token: who?.token, body, raw });
    const remove = (who, endpoint) =>
      call(DELETE, { method: 'DELETE', url: ROUTE, token: who?.token, body: { endpoint } });
    const reconcile = (who, endpoint) =>
      call(check, { url: ROUTE + '/check', token: who?.token, body: { endpoint } });
    const row = (endpoint) => prisma.pushSubscription.findUnique({ where: { endpoint } });
    const count = () => prisma.pushSubscription.count();
    // Chaque étape part d'une table vide.
    t.beforeEach(() => prisma.pushSubscription.deleteMany());

    await t.test('Activation : ligne créée pour le compte, réponse jamais mise en cache', async () => {
      const sub = browserSubscription();
      const before = Date.now();
      assert.deepEqual(await activate(A, sub), ok({ active: true }));
      const saved = await row(sub.endpoint);
      assert.equal(saved.user_id, A.id);
      assert.equal(saved.p256dh, sub.keys.p256dh);
      assert.equal(saved.auth, sub.keys.auth);
      assert.ok(saved.created_at.getTime() >= before - 1000);
      assert.equal(saved.last_success_at, null);
      // Chaque service push connu, par suffixe d'hôte, et l'administrateur comme le participant.
      for (const host of [
        'android.googleapis.com',
        'updates.push.services.mozilla.com',
        'web.push.apple.com',
        'wns2-par02p.notify.windows.com',
      ]) {
        assert.equal((await activate(B, browserSubscription(host))).status, 200, host);
      }
      assert.equal(await count(), 5);
    });

    await t.test('Endpoint d’un autre compte, activé par le bouton : rattaché, clés à jour', async () => {
      const sub = browserSubscription();
      await activate(B, sub);
      await prisma.pushSubscription.update({
        where: { endpoint: sub.endpoint },
        data: { created_at: new Date('2026-01-01'), last_success_at: new Date('2026-01-02') },
      });
      const renewed = { ...sub, keys: browserSubscription().keys };
      assert.deepEqual((await activate(A, renewed)).data, { active: true });
      const saved = await row(sub.endpoint);
      assert.equal(saved.user_id, A.id);
      assert.equal(saved.p256dh, renewed.keys.p256dh);
      assert.equal(saved.auth, renewed.keys.auth);
      // Nouvelle activation : date d'activation remise à maintenant, aucun envoi réussi pour A.
      assert.ok(saved.created_at > new Date('2026-01-01'));
      assert.equal(saved.last_success_at, null);
      assert.equal(await count(), 1);
    });

    await t.test('Abonnement invalide : 400 et rien n’est écrit', async () => {
      const sub = browserSubscription();
      const path = '/push/' + 'x'.repeat(2048 - 'https://fcm.googleapis.com/push/'.length);
      // Même abonnement, avec une clé aléatoire de la longueur donnée.
      const key = (name, bytes) => ({
        ...sub,
        keys: { ...sub.keys, [name]: randomBytes(bytes).toString('base64url') },
      });
      const cases = {
        'http:': { ...sub, endpoint: sub.endpoint.replace('https:', 'http:') },
        'hôte inconnu': { ...sub, endpoint: 'https://push.example.org/abonnement' },
        'hôte ressemblant': { ...sub, endpoint: 'https://evilfcm.googleapis.com/push/1' },
        'suffixe détourné': { ...sub, endpoint: 'https://fcm.googleapis.com.example.org/push/1' },
        'port explicite': { ...sub, endpoint: 'https://fcm.googleapis.com:8443/push/1' },
        identifiants: { ...sub, endpoint: 'https://moi:secret@fcm.googleapis.com/push/1' },
        'espace autour': { ...sub, endpoint: ` ${sub.endpoint}` },
        'plus de 2048 caractères': { ...sub, endpoint: 'https://fcm.googleapis.com' + path + 'x' },
        'p256dh de 64 octets': key('p256dh', 64),
        'p256dh de 66 octets': key('p256dh', 66),
        'auth de 15 octets': key('auth', 15),
        'auth de 17 octets': key('auth', 17),
        'auth en base64 classique': { ...sub, keys: { ...sub.keys, auth: '++++++++++++++++++++++' } },
        'clés absentes': { endpoint: sub.endpoint },
        'corps vide': null,
        texte: 'abonnement',
      };
      for (const [label, body] of Object.entries(cases)) {
        assert.deepEqual(await activate(A, body), REFUSED, label);
      }
      // JSON illisible, et endpoint invalide pour la désactivation et le rapprochement.
      assert.equal((await activate(A, undefined, '{"endpoint":')).status, 400);
      assert.deepEqual(await remove(A, 'http://fcm.googleapis.com/x'), REFUSED);
      assert.equal((await reconcile(A, 'https://push.example.org/x')).status, 400);
      assert.equal((await reconcile(A, 42)).status, 400);
      assert.equal(await count(), 0);
      // Exactement 2048 caractères : accepté ; une clé avec remplissage « = » aussi.
      const longest = { ...sub, endpoint: 'https://fcm.googleapis.com' + path };
      assert.equal(longest.endpoint.length, 2048);
      assert.equal((await activate(A, longest)).status, 200);
      const padded = browserSubscription();
      padded.keys.auth += '==';
      assert.equal((await activate(A, padded)).status, 200);
    });

    await t.test('Sans session : 401 sur les trois routes, rien n’est écrit ni supprimé', async () => {
      const sub = browserSubscription();
      await activate(A, sub);
      const expired = 'jeton-expire';
      await prisma.session.create({
        data: { token_hash: sha256(expired), user_id: B.id, expires_at: new Date(Date.now() - 1000) },
      });
      for (const token of [undefined, expired, 'jeton-inconnu']) {
        const who = token && { token };
        for (const response of [
          await activate(who, browserSubscription()),
          await reconcile(who, sub.endpoint),
          await remove(who, sub.endpoint),
        ]) {
          assert.deepEqual(response, SIGNED_OUT);
        }
      }
      assert.equal(await count(), 1);
      assert.equal((await row(sub.endpoint)).user_id, A.id);
    });

    await t.test('Rapprochement, même compte : confirmé, rien n’est écrit', async () => {
      const sub = browserSubscription();
      await activate(A, sub);
      const before = await row(sub.endpoint);
      assert.deepEqual(await reconcile(A, sub.endpoint), ok({ active: true }));
      assert.deepEqual(await row(sub.endpoint), before);
    });

    await t.test('Rapprochement, autre compte : ligne supprimée, activation proposée', async () => {
      const sub = browserSubscription();
      await activate(A, sub);
      assert.deepEqual(await reconcile(B, sub.endpoint), ok({ active: false, replaced: true }));
      assert.equal(await row(sub.endpoint), null);
      // B doit activer lui-même : le rapprochement suivant ne rattache rien.
      assert.deepEqual((await reconcile(B, sub.endpoint)).data, { active: false });
      assert.equal(await count(), 0);
    });

    await t.test('Rapprochement, endpoint inconnu : aucune ligne créée', async () => {
      assert.deepEqual((await reconcile(A, browserSubscription().endpoint)).data, { active: false });
      assert.equal(await count(), 0);
    });

    await t.test('Désactivation : seule la ligne du compte connecté est supprimée', async () => {
      const mine = browserSubscription();
      const theirs = browserSubscription('web.push.apple.com');
      await activate(A, mine);
      await activate(B, theirs);
      // DELETE ne supprime jamais la ligne d'un autre compte.
      assert.deepEqual(await remove(A, theirs.endpoint), ok({ active: false }));
      assert.equal((await row(theirs.endpoint)).user_id, B.id);
      assert.deepEqual((await remove(A, mine.endpoint)).data, { active: false });
      assert.equal(await row(mine.endpoint), null);
      // Rejouée (double toucher, déconnexion après désactivation) : sans effet.
      assert.equal((await remove(A, mine.endpoint)).status, 200);
      assert.equal(await count(), 1);
    });

    await t.test(
      'Connexion, réinitialisation, provisoire, expiration, déconnexion : lignes intactes',
      async () => {
        const login = (await import('../src/app/api/auth/login/route.js')).POST;
        const logout = (await import('../src/app/api/auth/logout/route.js')).POST;
        const reset = (await import('../src/app/api/members/[id]/password/route.js')).POST;
        const change = (await import('../src/app/api/auth/password/route.js')).POST;
        const { purgeExpired } = await import('../src/lib/auth.js');
        await prisma.user.update({
          where: { id: A.id },
          data: { password_hash: await hashPassword('ancien mot de passe') },
        });
        await activate(A, browserSubscription());
        await activate(B, browserSubscription('web.push.apple.com'));
        const before = await prisma.pushSubscription.findMany({ orderBy: { endpoint: 'asc' } });
        const intact = async (step) =>
          assert.deepEqual(
            await prisma.pushSubscription.findMany({ orderBy: { endpoint: 'asc' } }),
            before,
            step,
          );

        const credentials = { email: A.email, password: 'ancien mot de passe' };
        assert.equal((await call(login, { url: '/api/auth/login', body: credentials })).status, 200);
        await intact('connexion');
        const provisional = await call(reset, {
          url: `/api/members/${A.id}/password`,
          token: B.token,
          params: { id: A.id },
        });
        assert.equal(provisional.status, 200);
        assert.equal(await prisma.session.count({ where: { user_id: A.id } }), 0);
        await intact('réinitialisation par l’administrateur');
        const body = {
          email: A.email,
          password: provisional.data.password,
          newPassword: 'nouvelle phrase de passe',
        };
        assert.equal((await call(change, { url: '/api/auth/password', body })).status, 200);
        await intact('changement du provisoire');
        await prisma.session.create({
          data: {
            token_hash: sha256('session-echue'),
            user_id: A.id,
            expires_at: new Date(Date.now() - 1000),
          },
        });
        await purgeExpired();
        await intact('expiration et ménage des sessions');
        assert.equal((await call(logout, { url: '/api/auth/logout', token: B.token, body: {} })).status, 200);
        await intact('déconnexion côté serveur (le navigateur supprime lui-même sa ligne avant)');
        await prisma.rateLimit.deleteMany();
      },
    );

    await t.test('Suppression d’un compte : ses abonnements suivent (cascade)', async () => {
      // Équipe neuve : les sessions de A et B ont été fermées à l'étape précédente.
      const extra = await team();
      assert.equal((await activate(extra.participant, browserSubscription())).status, 200);
      assert.equal((await activate(extra.admin, browserSubscription())).status, 200);
      await prisma.user.delete({ where: { id: extra.participant.id } });
      assert.equal(await prisma.pushSubscription.count({ where: { user_id: extra.participant.id } }), 0);
      assert.equal(await count(), 1);
    });
  } finally {
    await db.close();
  }
});
