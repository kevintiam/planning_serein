/**
 * Navigation de l'espace connecté : libellés des sections par rôle, pour la barre latérale (ordinateur)
 * et la barre du bas (téléphone). Les identifiants et leur ordre viennent de SECTIONS (seule source).
 * Fonctions pures.
 */
import { SECTIONS } from './addresses.js';

/** Libellés longs : onglets de la barre latérale et fil d'Ariane de l'en-tête. */
export const TAB_LABELS = {
  admin: { planning: 'Planning mensuel', equipe: 'Mon équipe' },
  participant: { disponibilites: 'Mes disponibilités', planning: 'Mes tâches' },
};

/** Libellés courts, visibles sous les icônes de la barre du bas. */
export const SHORT_LABELS = {
  admin: { planning: 'Planning', equipe: 'Équipe' },
  participant: { disponibilites: 'Disponibilités', planning: 'Tâches' },
};

/** Onglets [identifiant, libellé long] de la barre latérale, dans l'ordre de SECTIONS. */
export function sidebarTabs(role) {
  return SECTIONS[role].map((section) => [section, TAB_LABELS[role][section]]);
}

/**
 * Entrées de section de la barre du bas, dans l'ordre de SECTIONS. L'identifiant sert aussi de nom
 * d'icône (NavIcon). L'entrée « Profil », qui ouvre le panneau de compte, est ajoutée par BottomBar.
 * @param role rôle du compte connecté
 * @param current section affichée (lue dans l'adresse) : son entrée est active (aria-current)
 * @param disabled vrai pendant une action, un enregistrement ou un chargement (comme la barre latérale)
 * @returns {{ section: string, label: string, current: boolean, disabled: boolean }[]}
 */
export function navItems(role, current, disabled) {
  return SECTIONS[role].map((section) => ({
    section,
    label: SHORT_LABELS[role][section],
    current: section === current,
    disabled: Boolean(disabled),
  }));
}
