'use client';
/** Réinitialisation du mot de passe d'un participant depuis « Mon équipe » (R6) : confirmer, envoyer, afficher une fois. */
import { useState } from 'react';
import { useSessionRequest } from './useSessionRequest.js';
/**
 * Le mot de passe provisoire n'existe que dans l'état de ce hook : jamais conservé ailleurs, il est
 * perdu à la fermeture de la boîte comme au changement de section ou de mois (annoncé à l'administrateur).
 * @param view adresse affichée (section et mois) : le provisoire n'est montré que sur la vue où il a été créé
 */
export function usePasswordReset(view) {
  const request = useSessionRequest();
  // Participant à confirmer { id, name } (null = fenêtre de confirmation fermée).
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Participant de la dernière demande en échec, pour « Réessayer ».
  const [failed, setFailed] = useState(null);
  // Dernier provisoire reçu { name, password, view }.
  const [result, setResult] = useState(null);

  /** Envoi après confirmation ; un 401 passe par la redirection commune de useSessionRequest. */
  async function send(member) {
    if (!member || busy) return;
    setBusy(true);
    setError('');
    try {
      const { password } = await request(`/api/members/${encodeURIComponent(member.id)}/password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      setResult({ name: member.name, password, view });
    } catch (err) {
      setError(err.message);
      setFailed(member);
    } finally {
      setTarget(null);
      setBusy(false);
    }
  }

  return {
    target,
    busy,
    error,
    // Provisoire à afficher, seulement sur la vue où il a été créé.
    shown: result?.view === view ? result : null,
    ask: (member) => {
      setError('');
      setTarget({ id: member.id, name: member.name });
    },
    cancel: () => setTarget(null),
    confirm: () => send(target),
    retry: () => send(failed),
    // « Fermer » : le provisoire est oublié.
    close: () => setResult(null),
  };
}
