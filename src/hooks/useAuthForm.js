'use client';
/** Le formulaire transmet ses valeurs (useState) au hook ; le hook les envoie au backend avec fetch. */
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { afterLogin } from '../domain/addresses.js';
import { clearInvitation } from './useInvitation.js';

/**
 * Envoie un corps JSON à une route d'authentification.
 * @returns la réponse JSON ; en cas d'échec, une Error portant le message du serveur et son statut.
 */
async function send(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.error || 'La requête a échoué.'), { status: response.status });
  }
  return data;
}

/**
 * Gère l'envoi du formulaire de connexion ou d'inscription, puis, après une réinitialisation par
 * l'administrateur, l'étape « Choisissez un nouveau mot de passe » sur la même page.
 * @param mode 'login' (→ POST /api/auth/login) ou 'register' (→ POST /api/auth/register)
 * @param retour paramètre fourni par la page de connexion
 */
export function useAuthForm(mode, retour) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Courriel et mot de passe provisoire acceptés par la connexion : gardés ici pour le changement,
  // jamais affichés (null = pas de changement demandé).
  const [provisional, setProvisional] = useState(null);
  // À l'ouverture de la connexion ou de l'inscription, le code d'invitation en mémoire est oublié tout de suite,
  // même si c'est la garde serveur qui a détecté l'expiration (le bouton retour restaurerait sinon la vue
  // administrateur depuis le cache du routeur, avec son code).
  useEffect(() => {
    clearInvitation();
  }, []);

  /** Arrivée dans l'espace : le retour demandé s'il appartient au rôle du compte, sinon /espace. */
  function enter(role) {
    router.replace(afterLogin(role, retour));
    router.refresh();
  }

  /**
   * @param event  événement submit du formulaire (pour bloquer le rechargement de la page)
   * @param values valeurs des useState du formulaire, par exemple { email, password }
   */
  async function submit(event, values) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      // La confirmation sert seulement à vérifier la saisie : elle n'est pas envoyée au backend.
      const { confirmPassword, ...body } = values;
      if (mode === 'register' && body.password !== confirmPassword) {
        throw new Error('Les deux mots de passe doivent être identiques.');
      }
      // Envoi au backend : le serveur répond { error } en cas de problème.
      const data = await send(`/api/auth/${mode}`, body);
      if (mode === 'register') {
        router.replace('/espace');
        router.refresh();
      } else if (data.passwordChangeRequired) {
        // Aucune session n'est ouverte : on reste sur /connexion, retour compris.
        setProvisional({ email: body.email, password: body.password });
      } else {
        enter(data.user?.role);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  /**
   * Remplace le mot de passe provisoire (POST /api/auth/password), puis ouvre l'espace.
   * @param values { newPassword, confirmPassword } ; la confirmation est vérifiée ici, sans requête.
   */
  async function changePassword(event, { newPassword, confirmPassword }) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (newPassword !== confirmPassword) throw new Error('Les deux mots de passe doivent être identiques.');
      const data = await send('/api/auth/password', { ...provisional, newPassword });
      enter(data.user?.role);
    } catch (err) {
      // Provisoire refusé (remplacé par une nouvelle réinitialisation) : retour à la connexion.
      if (err.status === 401) setProvisional(null);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return { submit, busy, error, changeRequired: provisional !== null, changePassword };
}
