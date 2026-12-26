/** Planning du téléphone (760 px ou moins) : liste par jour, à la place de la grille du mois (AD-9). */
import { monthDays, tasksByDay, todayKey } from '../domain/calendar.js';
import TaskCard from './TaskCard.jsx';

/**
 * Bouton d'un jour (administrateur) : toute la ligne ouvre « Attribuer une tâche », comme la case de la grille.
 * @param count nombre de personnes disponibles ce jour-là
 */
function AssignDay({ day, label, count, children, onDay }) {
  return (
    <button
      type="button"
      className="agenda-day"
      onClick={() => onDay(day)}
      aria-label={`Attribuer une tâche le ${label} — ${count} personne(s) disponible(s)`}
    >
      {children}
      <span className={`day-count ${count ? '' : 'zero'}`}>
        {count} dispo{count > 1 ? 's' : ''}
      </span>
      <span className="agenda-add" aria-hidden="true">
        +
      </span>
    </button>
  );
}

/**
 * Participant : seuls les jours avec une tâche. Administrateur : tous les jours du mois, pour attribuer une
 * tâche à un jour vide. Affichée ou masquée par agenda.css, jamais en JavaScript : le serveur et le
 * navigateur rendent la même page, quelle que soit la largeur.
 * @param month mois affiché (AAAA-MM)
 * @param tasks tâches du mois, déjà filtrées par activité
 * @param published faux : liste vide sans phrase, « Le planning est en préparation » l'explique déjà
 * @param admin active « Attribuer » et « Retirer »
 * @param availability, onDay, onRemove, busy comme dans PlanningCalendar
 */
export default function PlanningAgenda({
  month,
  tasks,
  published,
  admin,
  availability = {},
  onDay,
  onRemove,
  busy,
}) {
  const today = todayKey();
  const days = tasksByDay(tasks, admin ? monthDays(month) : []);
  if (!days.length) {
    return published ? (
      <p className="planning-agenda agenda-empty">Aucune tâche pour vous ce mois-ci.</p>
    ) : null;
  }
  return (
    <ol className="planning-agenda">
      {days.map(({ day, label, tasks: dayTasks }) => {
        const heading = (
          <>
            <time dateTime={day}>{label}</time>
            {day === today && <span className="agenda-today">Aujourd’hui</span>}
          </>
        );
        return (
          <li key={day} className={day === today ? 'today' : ''}>
            <h3>
              {admin ? (
                <AssignDay day={day} label={label} count={availability[day] ?? 0} onDay={onDay}>
                  {heading}
                </AssignDay>
              ) : (
                heading
              )}
            </h3>
            {dayTasks.map((task) => (
              <TaskCard key={task.id} task={task} onRemove={admin ? onRemove : undefined} busy={busy} />
            ))}
          </li>
        );
      })}
    </ol>
  );
}
