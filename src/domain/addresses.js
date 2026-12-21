/**
 * Adresses de l'espace connecté (architecture AD-2) : /<rôle>/<section>/<AAAA-MM>.
 * L'adresse est la seule source de la section et du mois affichés.
 * Fonctions pures, utilisées par les pages serveur et par la navigation côté navigateur.
 */
import { currentMonth, isValidMonth } from './calendar.js';

/** Sections de chaque rôle ; la première est la section par défaut. */
export const SECTIONS = {
  admin: ['planning', 'equipe'],
  participant: ['disponibilites', 'planning'],
};

/** Adresse complète d'une section et d'un mois, par exemple « /admin/equipe/2026-12 ». */
export function viewPath(role, section, month) {
  return `/${role}/${section}/${month}`;
}

/**
 * Lit les segments d'adresse qui suivent /<rôle> et donne la vue à afficher, sous sa forme complète.
 * - section inconnue ou d'un autre rôle : section par défaut du rôle, mois conservé ;
 * - mois absent ou invalide : mois courant à l'heure d'Ottawa ;
 * - segments en trop : ignorés.
 * redirect vaut true si l'adresse lue n'est pas exactement sa forme complète : la page redirige alors vers path.
 * @param role 'admin' ou 'participant' (rôle de la page demandée)
 * @param segments segments de [[...vue]] (undefined pour /admin ou /participant)
 * @param now instant de référence du mois courant
 * @returns {{ section: string, month: string, path: string, redirect: boolean }}
 */
export function resolveView(role, segments, now = new Date()) {
  const [first, second] = segments ?? [];
  const sections = SECTIONS[role];
  const section = sections.includes(first) ? first : sections[0];
  const month = isValidMonth(second) ? second : currentMonth(now);
  // Comparaison segment par segment : un segment encodé contenant « / » ne passe pas pour la forme complète.
  const redirect = segments?.length !== 2 || first !== section || second !== month;
  return { section, month, path: viewPath(role, section, month), redirect };
}

/** La page protégée et les requêtes de l'espace transmettent uniquement le chemin de la vue. */
export function loginPath(path) {
  return path ? `/connexion?retour=${encodeURIComponent(path)}` : '/connexion';
}

/** Next a déjà décodé le paramètre. Seule une vue complète du rôle authentifié est admise. */
export function afterLogin(role, retour) {
  if (typeof retour !== 'string' || !Object.hasOwn(SECTIONS, role)) return '/espace';
  const [, , section, month] = retour.split('/');
  if (!SECTIONS[role].includes(section) || !isValidMonth(month)) return '/espace';
  const path = viewPath(role, section, month);
  return retour === path ? path : '/espace';
}
