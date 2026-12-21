/**
 * Outils des tests d'envoi des notifications : faux abonnements de navigateur enregistrés en base,
 * clés VAPID de test, faux service push qui répond selon un scénario, appel du passage périodique
 * et capture des journaux.
 * Utilisé par tests/notifications-publication.test.mjs et tests/notifications-delivery.test.mjs.
 */
import { createECDH, randomBytes, randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import * as webpush from 'web-push';

/** Abonnement plausible (PushSubscription.toJSON()), copié de push-subscriptions.test.mjs. */
export function browserSubscription(host = 'fcm.googleapis.com') {
  return {
    endpoint: `https://${host}/push/${randomUUID()}`,
    expirationTime: null,
    keys: {
      p256dh: createECDH('prime256v1').generateKeys('base64url'),
      auth: randomBytes(16).toString('base64url'),
    },
  };
}

/** Enregistre un appareil abonné pour ce compte, comme l'activation ; rend son endpoint. */
export async function subscribe(prisma, user, host) {
  const { endpoint, keys } = browserSubscription(host);
  await prisma.pushSubscription.create({
    data: { endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: user.id },
  });
  return endpoint;
}

/** Pose des clés VAPID de test côté serveur ; rend les détails attendus par web-push. */
export function useVapidKeys() {
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = publicKey;
  process.env.VAPID_PRIVATE_KEY = privateKey;
  process.env.VAPID_SUBJECT = 'mailto:exploitant@example.org';
  return { subject: process.env.VAPID_SUBJECT, publicKey, privateKey };
}

/**
 * Faux service push. script.set(endpoint, [réponses]) : chaque appel consomme la suivante, 201 ensuite.
 * Une réponse est un code HTTP, 'reseau' (erreur sans réponse) ou 'silence' (ne répond jamais).
 * calls garde l'endpoint, le contenu décodé et les options de chaque envoi.
 */
export function fakePushService({ delayMs = 0 } = {}) {
  const calls = [];
  const script = new Map();
  async function send(subscription, payload, options) {
    calls.push({ endpoint: subscription.endpoint, keys: subscription.keys, payload, options });
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    const next = script.get(subscription.endpoint)?.shift() ?? 201;
    if (next === 'reseau') throw Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
    if (next === 'silence') return new Promise(() => {});
    if (next >= 200 && next < 300) return { statusCode: next, body: '', headers: {} };
    throw new webpush.WebPushError('Received unexpected response code', next, {}, '', subscription.endpoint);
  }
  const sentTo = (endpoint) => calls.filter((call) => call.endpoint === endpoint).length;
  return { calls, script, send, sentTo };
}

/** Capture console.error (le test vérifie ensuite qu'aucun endpoint ni clé n'y figure). */
export function captureErrors(t) {
  const lines = [];
  t.mock.method(console, 'error', (...args) => lines.push(args.map(String).join(' ')));
  return lines;
}

/** Appelle GET /api/cron/notifications comme cron-job.org ; authorization = valeur brute de l'en-tête. */
export async function callCron(GET, authorization) {
  const headers = authorization === undefined ? {} : { authorization };
  const response = await GET(new NextRequest('http://localhost/api/cron/notifications', { headers }));
  return {
    status: response.status,
    data: await response.json(),
    cache: response.headers.get('cache-control'),
  };
}
