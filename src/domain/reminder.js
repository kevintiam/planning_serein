/** Fenêtre du rappel mensuel (AD-8, C10), à l'heure d'Ottawa, quel que soit le fuseau du serveur. */
import { currentMonth, isValidMonth, shiftMonth } from './calendar.js';

const HOUR_MS = 60 * 60 * 1000;
/** Un rappel manqué se rattrape pendant 24 h, puis il est abandonné. */
const WINDOW_MS = 24 * HOUR_MS;
const OTTAWA_HOUR = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  hour: '2-digit',
  hourCycle: 'h23',
});

/** Instant du 27 à 9 h 00 à Ottawa : 13 h UTC à l'heure d'été, 14 h UTC à l'heure d'hiver. */
function reminderStart(month) {
  const summer = new Date(`${month}-27T13:00:00Z`);
  return Number(OTTAWA_HOUR.format(summer)) === 9 ? summer : new Date(summer.getTime() + HOUR_MS);
}

/**
 * Rappel dû à cet instant : du 27 à 9 h 00 (compris) au 28 à 9 h 00 (exclu). L'heure ne change jamais
 * entre ces deux jours au Canada (mars et novembre : au plus tard le 14).
 * @param {Date} [now]
 * @returns {{ month: string, expireAt: Date }|null} mois à déclarer (le suivant) et échéance fixe, ou null
 */
export function dueReminder(now = new Date()) {
  const current = currentMonth(now);
  const start = reminderStart(current);
  const expireAt = new Date(start.getTime() + WINDOW_MS);
  const month = shiftMonth(current, 1);
  return now >= start && now < expireAt && isValidMonth(month) ? { month, expireAt } : null;
}
