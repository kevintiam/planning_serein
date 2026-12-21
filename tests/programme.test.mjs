/**
 * Tests purs de l'export PDF du programme (src/domain/programme.js et src/domain/pdf.js) :
 * une ligne de la matrice du plan par test (mois type, plusieurs noms, homonymes, beaucoup de dates,
 * caractère hors Latin-1, aucune tâche, participant), puis la structure du fichier PDF lui-même.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  programmeGrid,
  displayNames,
  programmeFilename,
  canExportProgramme,
} from '../src/domain/programme.js';
import { tablePdf, winAnsi } from '../src/domain/pdf.js';

/** Tâche d'exemple : participant `id`, jour, activité et heure de début. */
const task = (id, name, day, title, start = '09:00') => ({
  participant_id: id,
  name,
  day,
  title,
  start,
  end: '12:00',
});
const SUNDAYS = ['2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25'];
const SEVEN = ['Stories', 'Photo', 'Selection', 'Creation', 'Redaction', 'Vignette', 'Video Invitation'];

/** Lit un PDF comme du texte Latin-1 : un octet = un caractère. */
const text = (bytes) => Buffer.from(bytes).toString('latin1');

/** Vérifie la structure : en-tête, table xref aux bons décalages, une seule page ; renvoie le texte. */
function checkPdf(bytes) {
  const pdf = text(bytes);
  assert.ok(pdf.startsWith('%PDF-1.4\n'));
  assert.ok(pdf.endsWith('%%EOF\n'));
  const xref = Number(pdf.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
  assert.equal(pdf.slice(xref, xref + 5), 'xref\n');
  const [, count] = pdf.slice(xref).match(/^xref\n0 (\d+)\n/);
  const entries = [...pdf.slice(xref).matchAll(/^(\d{10}) 00000 n \n/gm)].map((match) => Number(match[1]));
  assert.equal(entries.length, Number(count) - 1);
  entries.forEach((offset, index) =>
    assert.ok(pdf.startsWith(`${index + 1} 0 obj\n`, offset), `objet ${index + 1}`),
  );
  // Longueur du flux = octets réellement écrits entre « stream » et « endstream ».
  const [, length, stream] = pdf.match(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/);
  assert.equal(stream.length, Number(length));
  assert.match(pdf, /\/Type \/Pages \/Kids \[3 0 R\] \/Count 1 >>/);
  assert.equal(pdf.match(/\/Type \/Page /g).length, 1);
  return pdf;
}
const mediaBox = (pdf) =>
  pdf
    .match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)
    .slice(1)
    .map(Number);
const sizes = (pdf) => [...pdf.matchAll(/\/F[12] ([\d.]+) Tf/g)].map((match) => Number(match[1]));

test('Mois type : 4 dimanches et 7 activités → 4 colonnes, 7 lignes, une page A4 portrait', () => {
  const tasks = SUNDAYS.flatMap((day, column) =>
    SEVEN.map((title, row) =>
      task(`p${(row + column) % 5}`, `Personne${(row + column) % 5} Nom`, day, title),
    ),
  );
  const grid = programmeGrid({ tasks, members: [], month: '2026-10', teamName: 'Équipe Communication' });
  assert.equal(grid.year, '2026');
  assert.equal(grid.title, 'Équipe Communication — Octobre 2026');
  assert.deepEqual(grid.columns[0], { day: '2026-10-04', weekday: 'Dimanche', date: '04 octobre' });
  assert.equal(grid.columns.length, 4);
  assert.deepEqual(
    grid.rows.map((row) => row.label),
    ['STORIES', 'PHOTO', 'SÉLECTION', 'CRÉATION', 'RÉDACTION', 'VIGNETTE', 'VIDÉO INVITATION'],
  );
  assert.deepEqual(grid.rows[0].cells[0], ['PERSONNE0']);
  const pdf = checkPdf(tablePdf(grid));
  assert.deepEqual(mediaBox(pdf), [595.28, 841.89]);
  // Taille normale (12 pt) et année plus grande dans la case d'angle (18 pt).
  assert.ok(sizes(pdf).every((size) => size >= 12));
  assert.ok(pdf.includes('/F2 18 Tf (2026) Tj'));
  // En-tête orange et lignes alternées gris clair, comme le modèle.
  assert.ok(pdf.includes('1 0.6 0.4 rg'));
  assert.ok(pdf.includes('0.96 0.96 0.96 rg'));
});

test('Plusieurs noms dans une case : triés par heure de début, puis par nom', () => {
  const day = '2026-10-04';
  const tasks = [
    task('c', 'Zoé Roy', day, 'Stories', '10:00'),
    task('a', 'Amina Diallo', day, 'Stories', '10:00'),
    task('b', 'Nadia Roy', day, 'Stories', '08:30'),
    // Une même personne deux fois dans la case n'apparaît qu'une fois.
    task('b', 'Nadia Roy', day, 'Stories', '14:00'),
  ];
  const grid = programmeGrid({ tasks, members: [], month: '2026-10' });
  assert.deepEqual(grid.rows[0].cells[0], ['NADIA', 'AMINA', 'ZOÉ']);
  // Deux personnes au nom complet identique restent deux lignes dans la case.
  const twins = [task('x', 'Marie Roy', day, 'Photo'), task('y', 'Marie Roy', day, 'Photo')];
  assert.deepEqual(programmeGrid({ tasks: twins, month: '2026-10' }).rows[0].cells[0], [
    'MARIE ROY',
    'MARIE ROY',
  ]);
  assert.equal(grid.title, 'Octobre 2026');
});

test('Homonymes : prénom et initiale (« KEVIN W. ») ; initiale partagée → nom entier', () => {
  const names = displayNames([
    { id: 1, name: 'Kevin Tiam' },
    { id: 2, name: 'Kevin  Wamba ' },
    { id: 3, name: 'élodie côté' },
    { id: 4, name: 'Marc Tremblay' },
    { id: 5, name: 'Marc Thériault' },
    { id: 6, name: 'Marc' },
  ]);
  assert.equal(names.get(1), 'KEVIN T.');
  assert.equal(names.get(2), 'KEVIN W.');
  assert.equal(names.get(3), 'ÉLODIE');
  assert.equal(names.get(4), 'MARC TREMBLAY');
  assert.equal(names.get(5), 'MARC THÉRIAULT');
  assert.equal(names.get(6), 'MARC');
  // Les membres sans tâche comptent : un seul Kevin a des tâches, mais l'équipe en a deux.
  const grid = programmeGrid({
    tasks: [task(1, 'Kevin Tiam', '2026-10-04', 'Photo')],
    members: [
      { id: 1, name: 'Kevin Tiam' },
      { id: 2, name: 'Kevin Wamba' },
    ],
    month: '2026-10',
  });
  assert.deepEqual(grid.rows[0].cells[0], ['KEVIN T.']);
  // Dans le PDF, l'initiale qui distingue est en gras (police F2), comme dans le modèle.
  assert.ok(checkPdf(tablePdf(grid)).includes('/F1 12 Tf (KEVIN) Tj /F2 12 Tf ( T.) Tj'));
});

test('Intitulé ancien hors de la liste : ligne après les activités connues, en majuscules', () => {
  const day = '2026-10-04';
  const tasks = [
    task('a', 'Amina', day, 'Montage'),
    task('a', 'Amina', day, 'Photo'),
    task('a', 'Amina', day, 'Stories'),
  ];
  const grid = programmeGrid({ tasks, month: '2026-10' });
  assert.deepEqual(
    grid.rows.map((row) => row.label),
    ['STORIES', 'PHOTO', 'MONTAGE'],
  );
});

test('Beaucoup de dates : 22 jours → A4 paysage, texte réduit, toujours une seule page', () => {
  const titles = [
    'Stories',
    'Photo',
    'Selection',
    'Creation',
    'Redaction',
    'Vignette',
    'Citation',
    'Validation',
  ];
  const tasks = [];
  for (let day = 1; day <= 22; day++) {
    for (const title of titles) {
      for (let k = 0; k < 4; k++) {
        const id = (day + k) % 9;
        tasks.push(
          task(id, `Participant${id} Nom`, `2026-12-${String(day).padStart(2, '0')}`, title, `1${k}:00`),
        );
      }
    }
  }
  const grid = programmeGrid({ tasks, month: '2026-12' });
  assert.equal(grid.columns.length, 22);
  const pdf = checkPdf(tablePdf(grid));
  assert.deepEqual(mediaBox(pdf), [841.89, 595.28]);
  // Texte réduit : même le titre et l'année (plus grands que le texte) passent sous 12 pt.
  assert.ok(Math.max(...sizes(pdf)) < 12);
});

test('Colonnes étroites (23 jours) : un nom n’est jamais coupé, l’initiale reste avec le prénom', () => {
  const tasks = [];
  for (let day = 1; day <= 23; day++) {
    const [id, name] = day % 2 ? [1, 'Julien Martin'] : [2, 'Julien Gagnon'];
    tasks.push(task(id, name, `2026-12-${String(day).padStart(2, '0')}`, 'Photo'));
  }
  const pdf = checkPdf(tablePdf(programmeGrid({ tasks, month: '2026-12' })));
  // « JULIEN M. » est plus large que « décembre » : avant correction, « M. » passait seul à la ligne.
  assert.doesNotMatch(pdf, /Td \/F2 [\d.]+ Tf \([MG]\.\) Tj ET/);
  assert.match(pdf, /\(JULIEN\) Tj \/F2 [\d.]+ Tf \( M\.\) Tj ET/);
});

test('Caractère hors Latin-1 : remplacé par « ? », PDF toujours valide', () => {
  assert.equal(winAnsi('Zoé 😀 王'), 'Zo\xe9 ? ?');
  // Plage 0x80–0x9F de Windows-1252 : tiret long, euro, guillemet courbe, œ.
  assert.equal(winAnsi('—€’œ'), '\x97\x80\x92\x9c');
  // Accent décomposé (e + accent combinant) recomposé avant l'encodage.
  assert.equal(winAnsi('e\u0301'), '\xe9');
  const grid = programmeGrid({ tasks: [task('a', '王 Li', '2026-10-04', 'Photo')], month: '2026-10' });
  assert.deepEqual(grid.rows[0].cells[0], ['王']);
  assert.ok(checkPdf(tablePdf(grid)).includes('(?) Tj'));
});

test('Parenthèses et barre oblique inverse échappées dans les chaînes PDF', () => {
  const grid = programmeGrid({
    tasks: [task('a', 'Ana', '2026-10-04', 'Photo')],
    month: '2026-10',
    teamName: 'COM (a\\b)',
  });
  const pdf = checkPdf(tablePdf(grid));
  // Titre « COM (a\b) — … » écrit (COM \(a\\b\) …) dans le flux.
  assert.ok(pdf.includes('(COM \\(a\\\\b\\) '));
});

test('Aucune tâche : pas de bouton ; le tableau vide donne tout de même un PDF valide', () => {
  assert.equal(canExportProgramme({ admin: true, section: 'planning', tasks: [] }), false);
  assert.equal(canExportProgramme({ admin: true, section: 'planning', tasks: undefined }), false);
  const grid = programmeGrid({ tasks: [], month: '2026-10', teamName: 'COM' });
  assert.deepEqual([grid.columns, grid.rows], [[], []]);
  checkPdf(tablePdf(grid));
});

test('Participant : jamais de bouton PDF ; administrateur, planning et tâches : bouton présent', () => {
  const tasks = [task('a', 'Ana', '2026-10-04', 'Photo')];
  assert.equal(canExportProgramme({ admin: false, section: 'planning', tasks }), false);
  assert.equal(canExportProgramme({ admin: true, section: 'equipe', tasks }), false);
  assert.equal(canExportProgramme({ admin: true, section: 'planning', tasks }), true);
});

test('Nom du fichier sans accents : Programme-Decembre-2026.pdf', () => {
  assert.equal(programmeFilename('2026-12'), 'Programme-Decembre-2026.pdf');
  assert.equal(programmeFilename('2027-02'), 'Programme-Fevrier-2027.pdf');
  assert.equal(programmeFilename('2026-08'), 'Programme-Aout-2026.pdf');
});

test('Titre du document (Info) en UTF-16BE : les accents et le tiret long passent', () => {
  const grid = programmeGrid({
    tasks: [task('a', 'Ana', '2026-10-04', 'Photo')],
    month: '2026-10',
    teamName: 'É',
  });
  const pdf = checkPdf(tablePdf(grid));
  // « É — Octobre 2026 » : FEFF, É = 00C9, espace = 0020, tiret long = 2014.
  assert.match(pdf, /\/Title <FEFF00C9002020140020004F/);
});
