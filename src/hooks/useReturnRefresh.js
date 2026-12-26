'use client';
/** Actualisation au retour dans l'application (R16) : une application installée n'a pas de bouton « recharger ». */
import { useEffect, useRef } from 'react';

/** visibilitychange et focus arrivent souvent ensemble : une seule actualisation par retour. */
const SAME_RETURN_MS = 1000;

/**
 * Appelle refresh quand la page redevient visible (application rouverte, onglet) ou reprend le focus (autre
 * fenêtre, notification touchée alors que la page était déjà visible).
 * @param {() => void} refresh
 * @param {boolean} enabled faux pendant une action ou une saisie : rien ne doit être écrasé
 */
export function useReturnRefresh(refresh, enabled) {
  const last = useRef(0);
  // Sans dépendances : les écouteurs suivent toujours le dernier rendu (refresh et enabled à jour).
  useEffect(() => {
    if (!enabled) return;
    const onReturn = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last.current < SAME_RETURN_MS) return;
      last.current = Date.now();
      refresh();
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  });
}
