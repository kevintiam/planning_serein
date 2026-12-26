'use client';
/** Appels JSON de l'espace connecté. La connexion et l'inscription gèrent leurs propres erreurs. */
import { useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { loginPath } from '../domain/addresses.js';
import { clearInvitation } from './useInvitation.js';

/** Réseau coupé : fetch rejette une TypeError au texte anglais, propre au navigateur. Le type est gardé. */
const offline = (error) => {
  if (!(error instanceof TypeError)) throw error;
  throw new TypeError('Connexion impossible. Vérifiez votre réseau.');
};

export function useSessionRequest() {
  const router = useRouter();
  const path = usePathname();
  return useCallback(
    async (url, options) => {
      const response = await fetch(url, options).catch(offline);
      options?.signal?.throwIfAborted();
      if (response.status === 401) {
        clearInvitation();
        router.replace(loginPath(path));
      }
      const result = await response.json().catch(() => ({}));
      options?.signal?.throwIfAborted();
      if (!response.ok) throw new Error(result.error || 'La requête a échoué.');
      return result;
    },
    [router, path],
  );
}
