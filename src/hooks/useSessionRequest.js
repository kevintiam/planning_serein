'use client';
/** Appels JSON de l'espace connecté. La connexion et l'inscription gèrent leurs propres erreurs. */
import { useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { loginPath } from '../domain/addresses.js';
import { clearInvitation } from './useInvitation.js';

export function useSessionRequest() {
  const router = useRouter();
  const path = usePathname();
  return useCallback(
    async (url, options) => {
      const response = await fetch(url, options);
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
