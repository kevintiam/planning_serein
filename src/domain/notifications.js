/**
 * Notifications de l'appareil, en fonctions pures (aucune lecture globale), utilisées par
 * src/hooks/usePushSubscription.js :
 * - applicationServerKey(base64url) : clé publique VAPID → octets attendus par pushManager.subscribe ;
 * - notificationView(state)         : état du réglage « Notifications sur cet appareil » (R11)
 *                                     et présence de la carte de première ouverture (R10).
 */

/**
 * Décode une clé base64url (sans remplissage, comme NEXT_PUBLIC_VAPID_PUBLIC_KEY).
 * @param {string} base64url
 * @returns {Uint8Array}
 */
export function applicationServerKey(base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/**
 * État affiché, du plus bloquant au plus ordinaire :
 * - 'install'     : navigateur sans notifications, sur iPhone hors de l'application installée ;
 * - 'unsupported' : navigateur sans notifications (pas de PushManager, de service worker ou de Notification) ;
 * - 'denied'      : permission refusée, à rétablir dans les réglages du navigateur ;
 * - 'checking'    : rapprochement avec le serveur pas encore terminé ;
 * - 'active' ou 'inactive' : cet appareil reçoit, ou non, les notifications de ce compte.
 *
 * La carte (offer) n'apparaît que dans l'application installée, pour un appareil pris en charge,
 * non bloqué et non abonné, si le compte n'a pas choisi « Plus tard » sur cet appareil. Un abonnement
 * d'un autre compte qui vient d'être retiré (replaced) la propose de nouveau.
 * @param {{ supported: boolean, iphone: boolean, permission: string, active: boolean|null,
 *   installed: boolean, dismissed: boolean, replaced: boolean }} state
 * @returns {{ status: string, offer: boolean }}
 */
export function notificationView({ supported, iphone, permission, active, installed, dismissed, replaced }) {
  if (!supported) return { status: iphone && !installed ? 'install' : 'unsupported', offer: false };
  if (permission === 'denied') return { status: 'denied', offer: false };
  if (active === null || active === undefined) return { status: 'checking', offer: false };
  if (active) return { status: 'active', offer: false };
  return { status: 'inactive', offer: Boolean(installed && (!dismissed || replaced)) };
}
