'use client';
/** Chargement mensuel annulable, actions serveur (fetch) et messages communs au tableau. */
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
/**
 * Dernier code d'invitation généré dans cet onglet du navigateur.
 * Changer de section ou de mois change le paramètre de [[...vue]] : le routeur Next remonte alors
 * Workspace (nouvelle clé de cache) et ses états repartent de zéro. Le code, affiché une seule fois,
 * disparaîtrait au premier changement d'onglet ou de mois ; il est donc gardé ici.
 * Écrit seulement par invite(), donc dans le navigateur (au rendu serveur, il reste vide) ;
 * effacé à la déconnexion et à l'expiration de la session, pour ne jamais passer à un autre compte.
 */
let lastInvitation = '';
/**
 * État principal de l'espace : données du mois affiché, messages et actions serveur.
 * @param month mois « AAAA-MM » lu dans l'adresse (aucune copie locale : l'adresse est la seule source)
 */
export function usePlanning(month) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  // busy = une action est en cours : les boutons sont désactivés.
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  // Dernier code d'invitation généré (visible une seule fois), conservé au remontage.
  const [invitation, setInvitation] = useState(() => lastInvitation);
  // Recharge les données du mois affiché : GET /api/planning?month=AAAA-MM.
  const reload = useCallback(
    async (signal) => {
      const response = await fetch(`/api/planning?month=${encodeURIComponent(month)}`, {
        signal,
        cache: 'no-store',
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const err = new Error(result.error || 'La requête a échoué.');
        // Le code HTTP sert à détecter une session expirée (401).
        err.status = response.status;
        throw err;
      }
      setData(result);
    },
    [month],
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
        if (err.name === 'AbortError') return;
        // Session expirée : retour à la page de connexion.
        if (err.status === 401) {
          lastInvitation = '';
          router.replace('/connexion');
        } else setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload, router]);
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
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'La requête a échoué.');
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
      lastInvitation = result.invitation;
      setInvitation(result.invitation);
    });
  }
  /** Déconnexion (POST /api/auth/logout) puis retour à la page de connexion. */
  async function logout() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!response.ok) throw new Error('La déconnexion a échoué.');
      lastInvitation = '';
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
