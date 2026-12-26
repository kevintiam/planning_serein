'use client';
/**
 * Notifications de cet appareil (R10, R11, R17) : rapprochement au montage, activation, désactivation et
 * « Plus tard ». Les primitives du navigateur sont dans pushDevice.js ; l'état affiché vient de
 * notificationView (src/domain/notifications.js). Sans clé publique VAPID, rien n'est fait ni affiché.
 */
import { useEffect, useState } from 'react';
import { useSessionRequest } from './useSessionRequest.js';
import { notificationView } from '../domain/notifications.js';
import {
  deviceSubscription,
  pushKey,
  readDevice,
  reconcileOnce,
  rememberCheck,
  rememberOfferDismissed,
  subscribeDevice,
} from './pushDevice.js';

const JSON_HEADERS = { 'Content-Type': 'application/json' };
// Échec du navigateur ou du réseau (service push indisponible, service worker refusé…) : message français.
const DEVICE_ERROR = 'Les notifications n’ont pas pu être modifiées sur cet appareil. Réessayez plus tard.';

/** Message affiché : celui du serveur, sinon le message de l'appareil (les erreurs réseau sont des TypeError). */
const failure = (error) => (error instanceof TypeError || !error?.message ? DEVICE_ERROR : error.message);

/** Étape du navigateur dont l'échec (en anglais, propre au navigateur) devient DEVICE_ERROR. */
const onDevice = (promise) =>
  promise.catch(() => {
    throw new Error(DEVICE_ERROR);
  });

/**
 * @param user compte vérifié par la page serveur
 * @returns {{ available: boolean, status: string, offer: boolean, busy: boolean, error: string,
 *   retry: () => Promise<void>, enable: () => Promise<void>, disable: () => Promise<void>, dismissOffer: () => void }}
 */
export function usePushSubscription(user) {
  const request = useSessionRequest();
  const key = pushKey();
  // Ce que permet l'appareil, lu après le montage (null pendant le rendu serveur).
  const [device, setDevice] = useState(null);
  // null = rapprochement pas encore terminé ; sinon, la ligne de ce compte existe pour cet appareil.
  const [active, setActive] = useState(null);
  // true = la ligne d'un autre compte vient d'être retirée : la carte est proposée.
  const [replaced, setReplaced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Rapprochement à chaque chargement de l'espace (R17) : envoie l'endpoint courant, ne crée jamais de ligne.
  useEffect(() => {
    if (!key) return;
    const current = readDevice(window, user.id);
    setDevice(current);
    if (!current.supported) return;
    let mounted = true;
    reconcileOnce(user.id, async () => {
      const subscription = await deviceSubscription();
      // Navigateur non abonné : rien à rapprocher.
      if (!subscription) return { active: false };
      return request('/api/push/subscription/check', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
    })
      .then((result) => {
        if (!mounted) return;
        setActive(result.active === true);
        setReplaced(result.replaced === true);
      })
      // Vérification impossible (réseau) : l'activation reste proposée ; un 401 mène à la reconnexion.
      .catch(() => mounted && setActive(false));
    return () => {
      mounted = false;
    };
    // request suit l'adresse affichée, fixe pendant la vie de Workspace (remonté à chaque navigation).
  }, [key, user.id]);

  /** Activation au toucher : permission, abonnement du navigateur, puis ligne du compte (R10, R11). */
  async function enable() {
    if (busy || !device?.supported) return;
    setBusy(true);
    setError('');
    try {
      // Aucune attente avant la demande : Safari ne l'accepte que pendant le toucher.
      const permission = await onDevice(window.Notification.requestPermission());
      setDevice((value) => ({ ...value, permission }));
      // Refus ou fenêtre fermée : rien n'est bloqué, l'état l'indique.
      if (permission !== 'granted') return;
      const subscription = await onDevice(subscribeDevice(key));
      await request('/api/push/subscription', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(subscription.toJSON()),
      });
      rememberCheck(user.id, { active: true });
      setActive(true);
      setReplaced(false);
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  }

  /** Désactivation : la ligne de ce compte est supprimée, puis le navigateur est désabonné. */
  async function disable() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const subscription = await onDevice(deviceSubscription());
      if (subscription) {
        await request('/api/push/subscription', {
          method: 'DELETE',
          headers: JSON_HEADERS,
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        // La ligne n'existe plus : rien ne sera envoyé, même si le navigateur refuse le désabonnement.
        await subscription.unsubscribe().catch(() => {});
      }
      // Choix explicite : la carte de première ouverture ne revient pas, comme après « Plus tard ».
      rememberOfferDismissed(window, user.id);
      setDevice((value) => ({ ...value, dismissed: true }));
      rememberCheck(user.id, { active: false });
      setActive(false);
    } catch (err) {
      // Erreur affichée, état inchangé.
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  }

  /** « Plus tard » : la carte disparaît et ne revient pas pour ce compte sur cet appareil. */
  function dismissOffer() {
    rememberOfferDismissed(window, user.id);
    rememberCheck(user.id, { active: false });
    setDevice((value) => ({ ...value, dismissed: true }));
    setReplaced(false);
  }

  // « Réessayer » : l'action en échec est celle que l'état permet encore (il n'a pas changé).
  const retry = () => (active ? disable() : enable());

  const view =
    key && device ? notificationView({ ...device, active, replaced }) : { status: 'checking', offer: false };
  return { available: Boolean(key), ...view, busy, error, retry, enable, disable, dismissOffer };
}
