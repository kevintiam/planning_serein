'use client';
/** Le code reste en mémoire dans cet onglet quand un changement de mois remonte Workspace. */
import { useSyncExternalStore } from 'react';

let invitation = null;
const listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function update(value) {
  invitation = value;
  for (const listener of listeners) listener();
}

/** Une expiration, une déconnexion ou une nouvelle authentification clôt la session précédente. */
export function clearInvitation() {
  update(null);
}

/** Seul l'administrateur qui a demandé le code peut le retrouver au remontage. */
export function useInvitation(user) {
  const code = useSyncExternalStore(
    subscribe,
    () => (user.role === 'admin' && invitation?.owner === user.id ? invitation.code : ''),
    () => '',
  );
  return [code, (value) => update({ owner: user.id, code: value })];
}
