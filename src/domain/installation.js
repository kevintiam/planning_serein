/**
 * Détection pure de l'installation de Planning Serein : application installée et plateforme.
 * Aucune lecture globale : l'appelant passe window ou l'user agent (navigateur ou faux objet de test).
 * Source unique côté navigateur, réutilisée par l'aide d'installation et par les notifications (FR-10).
 */

/**
 * true si la page tourne dans l'application installée (ouverte depuis l'écran d'accueil).
 * @param win objet window du navigateur (ou un faux window dans les tests)
 */
export function isInstalled(win) {
  if (!win) return false;
  // Android, et iOS récent : la fenêtre de l'application installée répond au média display-mode.
  if (win.matchMedia?.('(display-mode: standalone)').matches) return true;
  // Safari iOS : propriété historique, true seulement depuis l'icône de l'écran d'accueil.
  return win.navigator?.standalone === true;
}

/**
 * Plateforme visée par l'aide d'installation.
 * L'UA iPhone couvre Safari, Chrome (CriOS) et Edge iOS ; l'iPad et l'ordinateur donnent 'other'.
 * @param userAgent chaîne navigator.userAgent
 * @returns {'android' | 'iphone' | 'other'}
 */
export function installPlatform(userAgent = '') {
  if (/Android/i.test(userAgent)) return 'android';
  if (/iPhone/.test(userAgent)) return 'iphone';
  return 'other';
}
