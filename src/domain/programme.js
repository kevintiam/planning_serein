/**
 * @module domain/programme
 * @description Modèle du programme mensuel exporté en PDF, au format du document « Programme-COM » :
 * l'année dans la case d'angle, une colonne par date qui a des tâches, une ligne par activité utilisée,
 * les prénoms en majuscules dans les cases. Aucun accès au navigateur : le rendu est dans domain/pdf.js.
 */
import { ACTIVITIES } from './activities.js';
import { monthLabel } from './calendar.js';

/** Libellés des lignes, en majuscules accentuées comme dans le modèle. */
const LABELS = {
  Stories: 'STORIES',
  Photo: 'PHOTO',
  Selection: 'SÉLECTION',
  Creation: 'CRÉATION',
  Redaction: 'RÉDACTION',
  Vignette: 'VIGNETTE',
  Citation: 'CITATIONS',
  'Video Invitation': 'VIDÉO INVITATION',
  Validation: 'VALIDATION',
  Publication: 'PUBLICATION',
};

// En-têtes des colonnes : « dimanche » puis « 04 octobre ».
const WEEKDAY = new Intl.DateTimeFormat('fr-CA', { weekday: 'long' });
const DAY_MONTH = new Intl.DateTimeFormat('fr-CA', { day: '2-digit', month: 'long' });

/** Majuscules à la française (« é » → « É »). */
const upper = (text) => text.toLocaleUpperCase('fr');
/** Première lettre en majuscule : « décembre 2026 » → « Décembre 2026 ». */
const capitalize = (text) => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
/** Mots d'un nom, sans espaces superflus. */
const words = (name = '') => name.trim().split(/\s+/).filter(Boolean);
/** Midi local : aucun basculement de date lié au fuseau horaire. */
const noon = (day) => new Date(`${day}T12:00:00`);

/**
 * Noms affichés dans les cases : le prénom (premier mot) en majuscules.
 * Prénom partagé : initiale du dernier mot et un point (« KEVIN W. ») ;
 * initiale encore partagée : dernier mot entier (« KEVIN WAMBA »).
 * @param people liste de { id, name } (membres de l'équipe et participants des tâches)
 * @returns {Map<string, string>} identifiant → nom affiché
 */
export function displayNames(people = []) {
  const unique = [...new Map(people.map((person) => [person.id, person])).values()];
  const first = (person) => upper(words(person.name)[0] ?? '?');
  const last = (person) => (words(person.name).length > 1 ? upper(words(person.name).at(-1)) : '');
  const withInitial = (person) => (last(person) ? `${first(person)} ${last(person)[0]}.` : first(person));
  const withLast = (person) => (last(person) ? `${first(person)} ${last(person)}` : first(person));
  // Vrai si une autre personne obtient le même texte avec cette règle.
  const shared = (person, rule) => unique.some((other) => other !== person && rule(other) === rule(person));
  return new Map(
    unique.map((person) => {
      if (!shared(person, first)) return [person.id, first(person)];
      if (!shared(person, withInitial)) return [person.id, withInitial(person)];
      return [person.id, withLast(person)];
    }),
  );
}

/**
 * Tableau du programme pour un mois.
 * @param tasks tâches du mois ({ participant_id, day, start, title, name })
 * @param members membres de l'équipe ({ id, name }), pour repérer les prénoms partagés
 * @param month mois « AAAA-MM »
 * @param teamName nom de l'équipe, repris dans le titre
 * @returns {{ year: string, title: string, columns: Array, rows: Array }}
 *   columns : { day, weekday, date } ; rows : { label, cells } où cells[i] liste les noms de la colonne i
 */
export function programmeGrid({ tasks = [], members = [], month, teamName = '' }) {
  const people = [...members, ...tasks.map((task) => ({ id: task.participant_id, name: task.name }))];
  const names = displayNames(people);
  const days = [...new Set(tasks.map((task) => task.day))].sort();
  const columns = days.map((day) => ({
    day,
    weekday: capitalize(WEEKDAY.format(noon(day))),
    date: DAY_MONTH.format(noon(day)),
  }));
  // Lignes : activités de la liste dans leur ordre, puis intitulés anciens par ordre alphabétique.
  const used = new Set(tasks.map((task) => task.title));
  const known = ACTIVITIES.filter((title) => used.has(title));
  const others = [...used]
    .filter((title) => !ACTIVITIES.includes(title))
    .sort((a, b) => a.localeCompare(b, 'fr'));
  const rows = [...known, ...others].map((title) => ({
    label: LABELS[title] ?? upper(title),
    cells: days.map((day) => {
      const ordered = tasks
        .filter((task) => task.title === title && task.day === day)
        .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name, 'fr'));
      // Une même personne deux fois dans la case n'apparaît qu'une fois (deux homonymes complets, deux fois).
      const ids = [...new Set(ordered.map((task) => task.participant_id))];
      return ids.map((id) => names.get(id));
    }),
  }));
  const title = [teamName.trim(), capitalize(monthLabel(month))].filter(Boolean).join(' — ');
  return { year: month.slice(0, 4), title, columns, rows };
}

/** Nom du fichier, sans accents : « 2026-12 » → « Programme-Decembre-2026.pdf ». */
export function programmeFilename(month) {
  const name = new Intl.DateTimeFormat('fr-CA', { month: 'long' }).format(noon(`${month}-01`));
  const plain = capitalize(name.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  return `Programme-${plain}-${month.slice(0, 4)}.pdf`;
}

/**
 * Le bouton « Exporter (PDF) » s'affiche pour l'administrateur, dans la section planning,
 * quand le mois affiché a au moins une tâche (même règle que « Imprimer »).
 */
export function canExportProgramme({ admin, section, tasks }) {
  return Boolean(admin && section === 'planning' && tasks?.length);
}
