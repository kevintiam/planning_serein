'use client';
/** Barre de filtres par activité : affichage ciblé des tâches du mois. */

/**
 * Filtre les tâches du calendrier par type d'activité.
 * @param {{ activities: Array<[string, number]>, total: number, selected: string, onSelect: (activity: string) => void }} props
 */
export default function ActivityFilter({ activities, total, selected, onSelect }) {
  if (total === 0) return null;

  return (
    <div className="activity-filter-bar" role="toolbar" aria-label="Filtrer les tâches par activité">
      <span className="filter-label">Activité :</span>
      <button
        type="button"
        className={`filter-pill ${!selected ? 'active' : ''}`}
        onClick={() => onSelect('')}
        aria-pressed={!selected}
      >
        Toutes <span>({total})</span>
      </button>
      {activities.map(([name, count]) => (
        <button
          key={name}
          type="button"
          className={`filter-pill ${selected === name ? 'active' : ''}`}
          data-activity={name}
          onClick={() => onSelect(selected === name ? '' : name)}
          aria-pressed={selected === name}
        >
          {name} <span>({count})</span>
        </button>
      ))}
    </div>
  );
}
