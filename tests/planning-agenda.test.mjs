/**
 * Planning sur téléphone, les deux rôles : regroupement des tâches par jour (src/domain/calendar.js),
 * liste vide, puis lecture des feuilles qui choisissent entre la liste et la grille.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { monthDays, tasksByDay } from '../src/domain/calendar.js';
import { PHONE, read, rule, rules, value } from './helpers/css.mjs';

const AGENDA = 'src/app/styles/agenda.css';
const RESPONSIVE = 'src/app/styles/responsive.css';
const task = (id, day, start) => ({ id, day, start, end: '23:00', title: 'Photo' });

test('Liste par jour : dates dans l’ordre, jours sans tâche absents, libellé lisible', () => {
  const days = tasksByDay([task('b', '2027-01-20', '08:00'), task('a', '2027-01-04', '09:00')]);
  assert.deepEqual(
    days.map(({ day, label }) => [day, label]),
    [
      ['2027-01-04', 'lundi 4 janvier'],
      ['2027-01-20', 'mercredi 20 janvier'],
    ],
  );
});

test('Liste par jour : deux tâches du même jour réunies, dans l’ordre des heures', () => {
  const source = [task('soir', '2027-01-04', '18:00'), task('matin', '2027-01-04', '09:00')];
  const days = tasksByDay(source);
  assert.equal(days.length, 1);
  assert.deepEqual(
    days[0].tasks.map((t) => t.id),
    ['matin', 'soir'],
  );
  // La liste reçue sert aussi à la grille : elle n'est pas modifiée.
  assert.deepEqual(
    source.map((t) => t.id),
    ['soir', 'matin'],
  );
  assert.deepEqual(tasksByDay([]), []);
});

test('Administrateur : tous les jours du mois, pour attribuer une tâche à un jour vide', () => {
  const days = tasksByDay([task('a', '2027-02-04', '09:00')], monthDays('2027-02'));
  assert.deepEqual(
    days.map(({ day }) => day),
    monthDays('2027-02'),
  );
  assert.deepEqual(
    days.filter(({ tasks }) => tasks.length).map(({ day }) => day),
    ['2027-02-04'],
  );
  assert.equal(tasksByDay([], monthDays('2027-02')).length, 28);
});

test('Administrateur : mêmes actions que la grille (attribuer, retirer, personnes disponibles)', () => {
  const agenda = read('src/components/PlanningAgenda.jsx');
  assert.match(agenda, /tasksByDay\(tasks, admin \? monthDays\(month\) : \[\]\)/);
  assert.match(agenda, /onClick=\{\(\) => onDay\(day\)\}/);
  assert.match(agenda, /onRemove=\{admin \? onRemove : undefined\}/);
  assert.match(agenda, /count=\{availability\[day\] \?\? 0\}/);
});

test('« Mon équipe » sur téléphone : une fiche par personne, chaque valeur avec son libellé', () => {
  const css = 'src/app/styles/team.css';
  assert.match(rule(css, PHONE, '.team-table td[data-label]::before'), /attr\(data-label\)/);
  const table = read('src/components/TeamTable.jsx');
  for (const label of ['Déclaration du mois', 'Jours indisponibles', 'Charge du mois'])
    assert.ok(table.includes(`data-label="${label}"`), label);
  for (const { media } of rules(read(css))) assert.ok([PHONE, '@media print'].includes(media), media);
});

test('Liste vide : phrase si le mois est publié, rien s’il est en préparation', () => {
  const agenda = read('src/components/PlanningAgenda.jsx');
  assert.match(agenda, /return published \? \([^:]*Aucune tâche pour vous ce mois-ci\.[^:]*\) : null;/);
  assert.match(read('src/components/Workspace.jsx'), /published=\{data\.published\}/);
});

test('Téléphone : la liste remplace la grille, pour les deux rôles ; ailleurs, la grille seule', () => {
  assert.equal(value(rule(AGENDA, '', '.planning-agenda'), 'display'), 'none');
  assert.equal(value(rule(AGENDA, PHONE, '.planning-agenda'), 'display'), 'block');
  assert.equal(value(rule(AGENDA, PHONE, '.calendar-scroll.has-agenda'), 'display'), 'none');
  assert.match(read('src/components/PlanningCalendar.jsx'), /className="calendar-scroll has-agenda"/);
  for (const { media } of rules(read(AGENDA))) assert.ok(['', PHONE, '@media print'].includes(media), media);
});

test('Impression : la grille du mois, même sur une page étroite', () => {
  assert.equal(value(rule(AGENDA, '@media print', '.planning-agenda'), 'display'), 'none !important');
  assert.equal(
    value(rule(AGENDA, '@media print', '.calendar-scroll.has-agenda'), 'display'),
    'block !important',
  );
});

test('Date du jour repérée dans la liste', () => {
  assert.match(read('src/components/PlanningAgenda.jsx'), /day === today && <span className="agenda-today">/);
});

test('360 px : indicateurs à la largeur du mot, titre du mois sur sa ligne, semaine entière', () => {
  assert.match(value(rule(RESPONSIVE, PHONE, '.stats'), 'grid-template-columns'), /min-content/);
  assert.equal(value(rule(RESPONSIVE, PHONE, '.month-nav'), 'flex-wrap'), 'wrap');
  assert.equal(value(rule(RESPONSIVE, PHONE, '.month-nav h2'), 'flex'), '1 0 100%');
  const grid = '.calendar-scroll:has(.selectable) :is(.week-grid, .calendar-grid)';
  assert.equal(value(rule(RESPONSIVE, PHONE, grid), 'min-width'), '0');
});
