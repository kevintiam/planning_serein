/** Calendrier de déclaration : dates sélectionnées = journées indisponibles. */
import { monthDays, monthOffset, todayKey, WEEKDAYS } from '../domain/calendar.js';
import Feedback from './Feedback.jsx';
/**
 * Grille où le participant coche ses jours d'indisponibilité.
 * @param declaration état et actions renvoyés par useDeclaration
 */
export default function AvailabilityCalendar({ month, declaration }) {
  const { days, toggle, toggleWeek, save, busy, confirmed, dirty, error, message, warning, closed, retry } =
    declaration;
  const today = todayKey();
  // Verrouillé pendant un envoi, ou définitivement si le mois est terminé.
  const locked = busy || closed;
  return (
    <>
      <div className="explanation">
        <strong>1. Sélectionnez vos jours indisponibles.</strong>
        <p>
          Les autres jours seront disponibles après validation. Cliquez sur un jour de semaine pour
          sélectionner toutes ses dates.
        </p>
      </div>
      <Feedback
        error={error}
        onRetry={retry}
        message={message}
        warning={closed ? 'Ce mois est terminé : sa déclaration ne peut plus être modifiée.' : warning}
      />
      <div className="calendar-scroll">
        {/* En-têtes cliquables : un clic coche ou décoche tous les jours de cette colonne. */}
        <div className="week-grid">
          {WEEKDAYS.map((day, index) => (
            <button
              key={day}
              disabled={locked}
              /* index 0 = lundi ; getDay() utilise 0 = dimanche, d'où le décalage « + 1 » puis « % 7 ». */
              onClick={() => toggleWeek((index + 1) % 7)}
              title={`Sélectionner ou retirer tous les ${day}`}
            >
              {day}
            </button>
          ))}
        </div>
        <div className="calendar-grid">
          {/* Cases vides avant le 1er du mois. */}
          {Array.from({ length: monthOffset(month) }, (_, index) => (
            <div className="day blank" key={`blank-${index}`} />
          ))}
          {monthDays(month).map((day) => (
            <button
              key={day}
              disabled={locked}
              onClick={() => toggle(day)}
              aria-pressed={days.includes(day)}
              aria-label={`${day} : ${days.includes(day) ? 'indisponible' : 'disponible'}`}
              className={`day selectable ${days.includes(day) ? 'unavailable' : ''} ${day === today ? 'today' : ''}`}
            >
              <strong>{Number(day.slice(-2))}</strong>
              <span>{days.includes(day) ? 'Indisponible' : 'Disponible'}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Bilan et actions : brouillon ou validation définitive du mois. */}
      <div className="submit-bar">
        <div>
          <b>{confirmed ? 'Déclaration validée' : dirty ? 'Modifications non enregistrées' : 'À valider'}</b>
          <small>
            {days.length} jour(s) indisponible(s) · {monthDays(month).length - days.length} jour(s)
            disponible(s)
          </small>
        </div>
        <div className="actions">
          <button disabled={locked || (!dirty && confirmed)} onClick={() => save(false)}>
            Enregistrer le brouillon
          </button>
          <button className="primary" disabled={locked || confirmed} onClick={() => save(true)}>
            {busy ? 'Enregistrement…' : '2. Valider le mois'}
          </button>
        </div>
      </div>
    </>
  );
}
