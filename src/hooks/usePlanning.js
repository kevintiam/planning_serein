'use client';
/** Chargement mensuel annulable, actions serveur (fetch) et messages communs au tableau. */
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useSessionRequest } from './useSessionRequest.js';
import { useInvitation, clearInvitation } from './useInvitation.js';
import { forgetDevice } from './pushDevice.js';
/**
 * État principal de l'espace : données du mois affiché, messages et actions serveur.
 * @param month mois « AAAA-MM » lu dans l'adresse (aucune copie locale : l'adresse est la seule source)
 * @param user compte vérifié par la page serveur
 */
export function usePlanning(month, user) {
  const router = useRouter();
  const request = useSessionRequest();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  // busy = une action est en cours : les boutons sont désactivés.
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  // Dernier code d'invitation généré (visible une seule fois), conservé au remontage.
  const [invitation, setInvitation] = useInvitation(user);
  // Recharge les données du mois affiché : GET /api/planning?month=AAAA-MM.
  const reload = useCallback(
    async (signal) => {
      const result = await request(`/api/planning?month=${encodeURIComponent(month)}`, {
        signal,
        cache: 'no-store',
      });
      setData(result);
    },
    [month, request],
  );
  // Chargement à chaque changement du mois reçu en paramètre. La requête précédente est annulée
  // pour qu'une réponse lente n'écrase pas le mois le plus récent.
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setLoading(true);
    setError('');
    setMessage('');
    reload(controller.signal)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);
  /**
   * Envoie une action au serveur (fetch), recharge le mois puis affiche le message de succès.
   * @param url     route API, par exemple '/api/publish'
   * @param method  'POST', 'PUT' ou 'DELETE'
   * @param body    données envoyées en JSON
   * @param success message affiché si tout s'est bien passé
   * @param onSuccess reçoit le résultat avant tout rechargement (données à conserver)
   * @returns la réponse du serveur, ou null en cas d'erreur (le message d'erreur est affiché).
   */
  async function mutate(url, method, body, success, onSuccess) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await request(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      onSuccess?.(result);
      setMessage(success);
      // L'action est déjà enregistrée : un échec de lecture ne doit pas perdre son résultat.
      await reload().catch(() => setError('Action enregistrée, mais le planning n’a pas pu être actualisé.'));
      return result;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  /** Nouveau code d'invitation. La confirmation est demandée par ConfirmDialog avant cet appel. */
  async function invite() {
    await mutate('/api/invitation', 'POST', {}, 'Nouveau code créé. Copiez-le maintenant.', (result) => {
      setInvitation(result.invitation);
    });
  }
  /**
   * Déconnexion (POST /api/auth/logout) puis retour à la page de connexion. Avant, l'appareil oublie
   * son abonnement aux notifications pour ce compte (AD-4) ; un échec n'empêche jamais la déconnexion.
   */
  async function logout() {
    setBusy(true);
    setError('');
    await forgetDevice();
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!response.ok) throw new Error('La déconnexion a échoué.');
      clearInvitation();
      router.replace('/connexion');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return {
    data,
    loading,
    busy,
    error,
    message,
    invitation,
    reload,
    invite,
    logout,
    publish: () => mutate('/api/publish', 'POST', { month }, 'Planning publié.'),
    removeTask: (id) => {
      if (window.confirm('Retirer cette tâche du planning ?')) {
        return mutate('/api/tasks', 'DELETE', { id }, 'Tâche retirée.');
      }
    },
  };
}
