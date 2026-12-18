/** Navigation commune : le parent décide s'il faut protéger un brouillon. */
import { monthLabel, currentMonth } from '../domain/calendar.js';
/** Flèche SVG ; `d` est le tracé (vers la gauche ou la droite). */
function Chevron({ d }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
/**
 * Titre du mois et flèches précédent / suivant.
 * @param month mois affiché, lu dans l'adresse
 * @param onMove appelé avec -1 ou +1
 * @param onToday appelé pour revenir au mois courant (heure d'Ottawa)
 * @param children boutons d'action affichés à droite (ex. « Publier »)
 */
export default function MonthBar({ month, onMove, onToday, disabled, children }) {
  const isCurrent = month === currentMonth();

  return (
    <div className="month-bar">
      <div className="month-nav">
        <h2>{monthLabel(month)}</h2>
        <button
          className="nav-arrow"
          aria-label="Mois précédent"
          disabled={disabled}
          onClick={() => onMove(-1)}
        >
          <Chevron d="M15 18l-6-6 6-6" />
        </button>
        <button
          className="nav-arrow"
          aria-label="Mois suivant"
          disabled={disabled}
          onClick={() => onMove(1)}
        >
          <Chevron d="M9 18l6-6-6-6" />
        </button>
        {onToday && (
          <button
            type="button"
            className="month-today-btn"
            disabled={disabled || isCurrent}
            onClick={onToday}
            aria-label="Revenir au mois en cours"
            title="Revenir au mois en cours"
          >
            <svg
              className="today-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              width="14"
              height="14"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>Aujourd’hui</span>
          </button>
        )}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
