/** Calculs de calendrier sans conversion implicite vers le fuseau UTC. */
/** En-têtes des colonnes : la semaine commence le lundi. */
export const WEEKDAYS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'];
/** Année, mois et jour (deux chiffres) à l’heure d’Ottawa, quel que soit le fuseau de l’appareil ou du serveur. */
const OTTAWA_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
/**
 * Date du jour « AAAA-MM-JJ » à l’heure d’Ottawa (America/Toronto), au format des cases du calendrier.
 * Identique côté serveur et côté navigateur.
 * @param now instant de référence (injecté par les tests)
 */
export function todayKey(now = new Date()) {
  const parts = Object.fromEntries(OTTAWA_DATE.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
/**
 * Mois en cours « AAAA-MM » à l’heure d’Ottawa, tiré de todayKey : seule source du mois courant (C17).
 * @param now instant de référence (injecté par les tests)
 */
export function currentMonth(now = new Date()) {
  return todayKey(now).slice(0, 7);
}
/** Mois « AAAA-MM » (entre 2000 et 2099). Seule définition, reprise par src/lib/validation.js. */
export const isValidMonth = (month) => typeof month === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(month);
/**
 * Premier mois encore modifiable : un mois ne ferme que lorsqu'il est terminé
 * partout sur la planète (UTC−12). Règle commune au navigateur et au serveur.
 */
export function oldestOpenMonth(now = new Date()) {
  return new Date(now.getTime() - 12 * 60 * 60 * 1000).toISOString().slice(0, 7);
}
/**
 * Tous les jours d’un mois : ["AAAA-MM-01", …].
 * Astuce : le jour 0 du mois suivant est le dernier jour du mois demandé.
 */
export function monthDays(month) {
  const [year, index] = month.split('-').map(Number);
  const length = new Date(year, index, 0).getDate();
  return Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}
/**
 * Nombre de cases vides avant le 1er dans une grille qui commence le lundi.
 * getDay() renvoie 0 pour dimanche : « + 6 » puis « % 7 » le décale en fin de semaine.
 * L'heure 12:00 évite tout basculement de date lié au fuseau horaire.
 */
export function monthOffset(month) {
  return (new Date(`${month}-01T12:00:00`).getDay() + 6) % 7;
}
/** Libellé lisible, par exemple « novembre 2026 ». */
export function monthLabel(month) {
  return new Date(`${month}-01T12:00:00`).toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' });
}
/** Avance ou recule de `amount` mois (gère le passage d’une année à l’autre). */
export function shiftMonth(month, amount) {
  const [year, index] = month.split('-').map(Number);
  const date = new Date(year, index - 1 + amount, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
/** Sélectionner à nouveau un jour de semaine entièrement coché le décoche. */
export function toggleWeekday(month, selected, weekday) {
  const days = monthDays(month).filter((day) => new Date(`${day}T12:00:00`).getDay() === weekday);
  const next = new Set(selected);
  const remove = days.every((day) => next.has(day));
  days.forEach((day) => (remove ? next.delete(day) : next.add(day)));
  return [...next].sort();
}
/** Date lisible sans l'année, par exemple « lundi 4 janvier » (liste du téléphone, alerte de conflit). */
export const dayLabel = (day) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
/**
 * Tâches regroupées par jour, dans l'ordre des dates puis des heures. Les jours sans tâche sont absents,
 * sauf ceux de `always`.
 * @param tasks tâches du mois ({ day: 'AAAA-MM-JJ', start: 'HH:MM', … }), non modifiées
 * @param always jours à garder même vides (tout le mois pour l'administrateur), dans l'ordre
 * @returns [{ day, label, tasks }]
 */
export function tasksByDay(tasks, always = []) {
  const days = new Map(always.map((day) => [day, []]));
  const sorted = [...tasks].sort((a, b) => `${a.day} ${a.start}`.localeCompare(`${b.day} ${b.start}`));
  for (const task of sorted) {
    if (!days.has(task.day)) days.set(task.day, []);
    days.get(task.day).push(task);
  }
  return [...days].map(([day, dayTasks]) => ({ day, label: dayLabel(day), tasks: dayTasks }));
}
/** Nombre de participants disponibles par jour : déclaration validée et pas d'absence ce jour-là.
    Les horaires des tâches ne sont pas pris en compte ici (le dialogue les vérifie). */
export function dailyAvailability(month, members, declarations, absences) {
  const validated = new Set(declarations.filter((row) => row.confirmed_at).map((row) => row.user_id));
  const ready = members.filter((member) => validated.has(member.id));
  const absent = new Set(absences.map((row) => `${row.user_id}|${row.day}`));
  return Object.fromEntries(
    monthDays(month).map((day) => [day, ready.filter((member) => !absent.has(`${member.id}|${day}`)).length]),
  );
}
