/**
 * Navigation sur téléphone : entrées de la barre du bas par rôle (src/domain/navigation.js), puis
 * lecture des feuilles de style pour les règles sans rendu de composant (seuil unique, cibles tactiles,
 * zone sûre, réserve du bas, messages et impression).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { navItems, sidebarTabs } from '../src/domain/navigation.js';
import { SECTIONS } from '../src/domain/addresses.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const PHONE = '@media (max-width: 760px)';

/** Règles d'une feuille : { media, selector, body }, media vide hors @media. Commentaires retirés. */
function rules(css) {
  const out = [];
  const walk = (text, media) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      let depth = 1;
      let close = open + 1;
      for (; depth > 0; close++) depth += text[close] === '{' ? 1 : text[close] === '}' ? -1 : 0;
      const prelude = text.slice(i, open).trim();
      const body = text.slice(open + 1, close - 1);
      if (prelude.startsWith('@media')) walk(body, prelude);
      else out.push({ media, selector: prelude, body });
      i = close;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''), '');
  return out;
}

/** Corps de la règle `selector` sous `media` ; échoue si elle n'existe pas. */
function rule(path, media, selector) {
  const found = rules(read(path)).find((r) => r.media === media && r.selector === selector);
  assert.ok(found, `${path} : ${media || 'hors @media'} ${selector}`);
  return found.body;
}

/** Valeur de la propriété `name` dans le corps d'une règle (undefined si absente). */
function value(body, name) {
  return body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].trim();
}

test('Barre du bas : sections du rôle dans l’ordre de SECTIONS, libellés courts, section courante active', () => {
  assert.deepEqual(navItems('participant', 'disponibilites', false), [
    { section: 'disponibilites', label: 'Disponibilités', current: true, disabled: false },
    { section: 'planning', label: 'Tâches', current: false, disabled: false },
  ]);
  assert.deepEqual(navItems('admin', 'planning', false), [
    { section: 'planning', label: 'Planning', current: true, disabled: false },
    { section: 'equipe', label: 'Équipe', current: false, disabled: false },
  ]);
  for (const [role, sections] of Object.entries(SECTIONS)) {
    assert.deepEqual(
      navItems(role, sections[0]).map((item) => item.section),
      sections,
      role,
    );
  }
});

test('Barre du bas : l’entrée active suit la section de l’adresse', () => {
  // Après un toucher sur « Tâches », la page reçoit la nouvelle section : seule son entrée est active.
  const after = navItems('participant', 'planning', false);
  assert.deepEqual(
    after.map((item) => [item.section, item.current]),
    [
      ['disponibilites', false],
      ['planning', true],
    ],
  );
  assert.deepEqual(
    navItems('admin', 'equipe', false).map((item) => item.current),
    [false, true],
  );
});

test('Barre du bas : entrées de section désactivées pendant une action ou un chargement', () => {
  for (const role of Object.keys(SECTIONS)) {
    assert.ok(
      navItems(role, SECTIONS[role][0], true).every((item) => item.disabled),
      role,
    );
    assert.ok(
      navItems(role, SECTIONS[role][0], false).every((item) => !item.disabled),
      role,
    );
  }
});

test('Barre latérale : mêmes sections, libellés longs inchangés', () => {
  assert.deepEqual(sidebarTabs('participant'), [
    ['disponibilites', 'Mes disponibilités'],
    ['planning', 'Mes tâches'],
  ]);
  assert.deepEqual(sidebarTabs('admin'), [
    ['planning', 'Planning mensuel'],
    ['equipe', 'Mon équipe'],
  ]);
});

test('Chaque section et l’entrée « Profil » ont une icône (une seule source des tracés)', () => {
  const icons = read('src/components/NavIcon.jsx');
  for (const name of [...new Set(Object.values(SECTIONS).flat()), 'compte']) {
    assert.match(icons, new RegExp(`^\\s+${name}:`, 'm'), name);
  }
  assert.match(read('src/components/Sidebar.jsx'), /import NavIcon from '\.\/NavIcon\.jsx'/);
  assert.match(read('src/components/BottomBar.jsx'), /import NavIcon from '\.\/NavIcon\.jsx'/);
});

test('Au-dessus de 760 px, pas de barre du bas ; en dessous, fixée en bas', () => {
  assert.equal(value(rule('src/app/styles/bottom-bar.css', '', '.bottom-bar'), 'display'), 'none');
  const phone = rule('src/app/styles/bottom-bar.css', PHONE, '.bottom-bar');
  assert.equal(value(phone, 'display'), 'flex');
  assert.equal(value(phone, 'position'), 'fixed');
  // Toute règle téléphone de la feuille s'écrit avec le seuil unique.
  for (const media of new Set(rules(read('src/app/styles/bottom-bar.css')).map((r) => r.media))) {
    assert.ok(media === '' || media === PHONE, media);
  }
});

test('Entrées d’au moins 44 × 44 px (C6)', () => {
  const button = rule('src/app/styles/bottom-bar.css', PHONE, '.bottom-bar button');
  assert.ok(parseFloat(value(button, 'min-width')) >= 44);
  assert.ok(parseFloat(value(button, 'min-height')) >= 44);
  const close = rule('src/app/styles/bottom-bar.css', '', '.account-panel .close');
  assert.ok(parseFloat(value(close, 'width')) >= 44);
  assert.ok(parseFloat(value(close, 'height')) >= 44);
});

test('Zone sûre : viewportFit « cover », marges du bas et de l’encoche', () => {
  assert.match(read('src/app/layout.jsx'), /viewportFit: 'cover'/);
  const padding = value(rule('src/app/styles/bottom-bar.css', PHONE, '.bottom-bar'), 'padding');
  for (const side of ['bottom', 'left', 'right'])
    assert.match(padding, new RegExp(`safe-area-inset-${side}`));
  // Le reste de la page s'écarte de l'encoche en paysage.
  const body = value(rule('src/app/styles/tokens.css', '', 'body'), 'padding-inline');
  assert.match(body, /safe-area-inset-left.*safe-area-inset-right/);
});

test('Rien sous la barre : réserve du bas, messages au-dessus et dans la largeur de l’écran', () => {
  const main = rule('src/app/styles/responsive.css', PHONE, '.main-area');
  assert.match(value(main, 'padding-bottom'), /var\(--bottom-bar\).*safe-area-inset-bottom/);
  const toast = rule('src/app/styles/toasts.css', PHONE, '.toast-container');
  assert.match(value(toast, 'bottom'), /var\(--bottom-bar\).*safe-area-inset-bottom/);
  assert.equal(value(toast, 'min-width'), '0');
  assert.ok(value(toast, 'left') && value(toast, 'right'), 'message calé sur les deux bords');
});

test('Haut de l’écran sur téléphone : la marque seule', () => {
  const hidden = rules(read('src/app/styles/responsive.css')).find(
    (r) => r.media === PHONE && value(r.body, 'display') === 'none' && r.selector.includes('.profile'),
  );
  assert.ok(hidden, 'règle qui masque le profil');
  assert.match(hidden.selector, /\.sidebar nav/);
});

test('Impression : ni barre du bas ni panneau de compte', () => {
  const print = rules(read('src/app/styles/print.css')).find(
    (r) => r.media === '@media print' && r.selector.includes('.sidebar'),
  );
  assert.ok(print);
  const selectors = print.selector.split(',').map((s) => s.trim());
  assert.ok(selectors.includes('.bottom-bar') && selectors.includes('.account-panel'));
});

test('La feuille de la barre du bas est importée avant responsive.css', () => {
  const globals = read('src/app/globals.css');
  const bar = globals.indexOf("'./styles/bottom-bar.css'");
  assert.ok(bar > 0 && bar < globals.indexOf("'./styles/responsive.css'"));
});
