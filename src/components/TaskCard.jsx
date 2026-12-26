/** Carte d'une tâche : activité, horaire et personne. Partagée par la grille du mois et la liste par jour. */
import { initials } from '../domain/format.js';

/**
 * @param task tâche renvoyée par /api/planning (title, start, end, name, conflict)
 * @param onRemove retire la tâche (administrateur) ; sans lui, pas de bouton « Retirer »
 * @param busy désactive « Retirer » pendant une action
 */
export default function TaskCard({ task, onRemove, busy }) {
  return (
    <article className={`task ${task.conflict ? 'conflict' : ''}`} data-activity={task.title}>
      <div className="task-header">
        <span className="task-pill">{task.title}</span>
        <small className="task-time">
          {task.start}–{task.end}
        </small>
      </div>
      <div className="task-member">
        <span className="task-avatar" aria-hidden="true">
          {initials(task.name)}
        </span>
        <span className="task-name">{task.name}</span>
      </div>
      {task.conflict && <small className="task-conflict">Disponibilité à revoir</small>}
      {onRemove && (
        <button
          className="remove"
          disabled={busy}
          onClick={() => onRemove(task.id)}
          aria-label={`Retirer ${task.title}`}
        >
          Retirer
        </button>
      )}
    </article>
  );
}
