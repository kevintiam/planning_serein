/**
 * @module domain/ics
 * @description Génération d'un fichier iCalendar (.ics, RFC 5545) pour importer
 * les tâches du planning dans Google Calendar, Apple Calendar ou Outlook.
 */

/** Formate une date et heure « AAAA-MM-JJ » + « HH:MM » en format iCal « AAAAMMJJTHHMMSS ». */
function formatIcsDateTime(day, time) {
  const cleanDay = day.replace(/-/g, '');
  const cleanTime = time.replace(/:/g, '') + '00';
  return `${cleanDay}T${cleanTime}`;
}

/** Échappe les caractères réservés iCalendar (\, ;, ,, retour chariot). */
function escapeIcsText(text = '') {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/**
 * Génère le contenu d'un calendrier iCal (.ics) à partir des tâches.
 * @param {Array<Object>} tasks - tâches ({ id, day, start, end, title, name })
 * @param {string} teamName - nom de l'équipe
 * @param {string} month - « AAAA-MM »
 * @returns {string} texte au format RFC 5545
 */
export function generateIcs(tasks = [], teamName = 'Équipe', month = '') {
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';

  const events = tasks.map((task) => {
    const dtStart = formatIcsDateTime(task.day, task.start);
    const dtEnd = formatIcsDateTime(task.day, task.end);
    const summary = escapeIcsText(`[${teamName}] ${task.title}`);
    const description = escapeIcsText(
      `Activité : ${task.title}\nAssigné à : ${task.name}\nÉquipe : ${teamName}\nMois : ${month}`,
    );

    return [
      'BEGIN:VEVENT',
      `UID:${task.id || `${task.day}-${task.start}`}@planningserein`,
      `DTSTAMP:${now}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Planning Serein//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Planning ${teamName} - ${month}`)}`,
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

/** Déclenche le téléchargement d'un fichier .ics dans le navigateur. */
export function downloadIcs(filename, icsContent) {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
