/** Règle du bouton « Publier le planning du mois », sans React ni base de données. */

/**
 * Publier est utile et permis si le mois est en brouillon, sans conflit, et s'il a au moins une tâche.
 * Un mois vidé de ses tâches se publie aussi quand les participants voient encore une version publiée :
 * sinon ils garderaient des tâches retirées, sans aucun moyen de les effacer.
 * @param data réponse de /api/planning (administrateur), ou null pendant le chargement
 * @returns {boolean}
 */
export function canPublish(data) {
  if (!data || data.published) return false;
  if (data.tasks.some((task) => task.conflict)) return false;
  return data.tasks.length > 0 || data.has_published_version;
}
