/**
 * Notifications côté navigateur, sans React (R10, R11, R17) : service worker, abonnement de l'appareil,
 * choix « Plus tard » et oubli de l'appareil à la déconnexion. Utilisé par usePushSubscription.js
 * et usePlanning.js. Le module serveur src/lib/push n'est jamais importé ici (AD-1) : tout passe
 * par les routes /api/push.
 *
 * - pushKey()                  : clé publique VAPID ('' = notifications non configurées, aucune interface).
 * - readDevice(win, userId)    : prise en charge, iPhone, application installée, permission, « Plus tard ».
 * - deviceSubscription()       : enregistre /sw.js (portée /) et lit l'abonnement courant du navigateur.
 * - subscribeDevice(publicKey) : abonne le navigateur, permission déjà accordée (bouton seulement).
 * - reconcileOnce(userId, run) : un seul rapprochement par chargement du document et par compte.
 * - forgetDevice()             : supprime la ligne de cet appareil puis le désabonne ; n'échoue jamais.
 */
import { installPlatform, isInstalled } from '../domain/installation.js';
import { applicationServerKey } from '../domain/notifications.js';

// Clé de localStorage, suivie de l'identifiant du compte : « Plus tard » vaut pour ce compte sur cet appareil.
const DISMISS_KEY = 'planning-serein:notifications-plus-tard:';
// Au-delà, la déconnexion n'attend plus la suppression de la ligne.
const FORGET_TIMEOUT_MS = 5000;

// Dernier rapprochement : { userId, result } ; result = promesse de { active, replaced? }.
let check = null;

/** Clé publique VAPID, inscrite dans le code du navigateur au build ('' si elle n'est pas définie). */
export function pushKey() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
}

/**
 * Ce que l'appareil permet, lu après le montage (jamais pendant le rendu serveur).
 * @param win objet window du navigateur (ou un faux window dans les tests)
 * @param userId compte connecté, pour le choix « Plus tard »
 */
export function readDevice(win, userId) {
  const navigator = win.navigator ?? {};
  let dismissed = false;
  try {
    dismissed = win.localStorage.getItem(DISMISS_KEY + userId) === '1';
  } catch {
    /* Stockage indisponible : la carte peut revenir au prochain chargement. */
  }
  return {
    supported: 'serviceWorker' in navigator && 'PushManager' in win && 'Notification' in win,
    iphone: installPlatform(navigator.userAgent) === 'iphone',
    installed: isInstalled(win),
    permission: win.Notification?.permission ?? 'default',
    dismissed,
  };
}

/** « Plus tard » : la carte ne revient plus pour ce compte sur cet appareil (stockage indisponible : ignoré). */
export function rememberOfferDismissed(win, userId) {
  try {
    win.localStorage.setItem(DISMISS_KEY + userId, '1');
  } catch {
    /* La carte reste masquée jusqu'au prochain chargement. */
  }
}

/**
 * Enregistre /sw.js, portée « / ». Le navigateur renvoie l'enregistrement existant (et vérifie au passage
 * une nouvelle version) : appelé au rapprochement, une fois par chargement, et lors des actions du réglage.
 */
function registerWorker() {
  return navigator.serviceWorker.register('/sw.js', { scope: '/' });
}

/** Abonnement courant du navigateur (null s'il n'est pas abonné), après l'enregistrement de /sw.js. */
export async function deviceSubscription() {
  return (await registerWorker()).pushManager.getSubscription();
}

/** Vrai si l'abonnement a été créé avec cette clé (navigateur qui ne l'expose pas : considéré comme vrai). */
function sameKey(buffer, key) {
  if (!buffer) return true;
  const bytes = new Uint8Array(buffer);
  return bytes.length === key.length && bytes.every((byte, index) => byte === key[index]);
}

/**
 * Abonne le navigateur, la permission étant accordée. N'est appelé que par le bouton d'activation :
 * jamais de réabonnement silencieux. Un abonnement existant fait avec la même clé est réutilisé ;
 * fait avec une autre clé (clés renouvelées), il est remplacé, sinon le navigateur refuserait.
 * @param {string} publicKey clé publique VAPID en base64url
 * @returns {Promise<PushSubscription>}
 */
export async function subscribeDevice(publicKey) {
  await registerWorker();
  // L'abonnement exige un service worker actif.
  const ready = await navigator.serviceWorker.ready;
  const key = applicationServerKey(publicKey);
  const current = await ready.pushManager.getSubscription();
  if (current && sameKey(current.options?.applicationServerKey, key)) return current;
  if (current) await current.unsubscribe();
  return ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

/**
 * Rapprochement fait une seule fois par chargement du document et par compte : Workspace est remonté à
 * chaque changement de section ou de mois, le résultat (dont replaced) est gardé. Un échec sera retenté.
 * @param {string} userId compte connecté
 * @param {() => Promise<{ active: boolean, replaced?: boolean }>} run rapprochement à lancer si besoin
 */
export function reconcileOnce(userId, run) {
  if (check?.userId !== userId) {
    const entry = { userId, result: run() };
    check = entry;
    entry.result.catch(() => {
      if (check === entry) check = null;
    });
  }
  return check.result;
}

/** Retient l'état connu après une activation, une désactivation ou « Plus tard ». */
export function rememberCheck(userId, result) {
  check = { userId, result: Promise.resolve(result) };
}

/**
 * Déconnexion (AD-4) : supprime la ligne de cet appareil pour le compte encore connecté, puis désabonne
 * le navigateur. fetch simple, sans redirection sur 401 : aucune erreur (réseau, 401, navigateur sans
 * service worker) n'empêche la déconnexion. L'attente entière est bornée : unsubscribe() contacte le service
 * push et peut rester sans réponse sur un réseau lent ; il se termine alors après la déconnexion.
 */
export async function forgetDevice() {
  check = null;
  let timer;
  const limit = new Promise((resolve) => (timer = setTimeout(resolve, FORGET_TIMEOUT_MS)));
  await Promise.race([unsubscribeDevice(), limit]);
  clearTimeout(timer);
}

/** Suppression de la ligne, puis désabonnement ; ne rejette jamais. */
async function unsubscribeDevice() {
  try {
    const current = await globalThis.navigator?.serviceWorker?.getRegistration('/');
    const subscription = await current?.pushManager?.getSubscription();
    if (!subscription) return;
    try {
      await fetch('/api/push/subscription', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
        signal: AbortSignal.timeout?.(FORGET_TIMEOUT_MS),
      });
    } catch {
      /* Ligne restée en base : le navigateur est tout de même désabonné ci-dessous. */
    }
    await subscription.unsubscribe();
  } catch {
    /* Rien ne bloque la déconnexion. */
  }
}
