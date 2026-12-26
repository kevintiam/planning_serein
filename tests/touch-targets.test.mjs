/**
 * Cibles tactiles du téléphone (C6) : la règle commune de touch.css impose 44 × 44 px, et aucune autre
 * feuille ne redescend en dessous. Lecture des feuilles de style ; les tailles rendues se mesurent en recette.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { PHONE, read, rules, value } from './helpers/css.mjs';

const TOUCH = 'src/app/styles/touch.css';
const selectors = (rule) => rule.selector.split(',').map((s) => s.trim());

test('Règle commune : boutons, champs et liens d’au moins 44 × 44 px sur téléphone', () => {
  const phone = rules(read(TOUCH));
  assert.ok(
    phone.every((r) => r.media === PHONE),
    'rien au-dessus du seuil : l’ordinateur ne change pas',
  );
  const reaches = (target, property) =>
    phone.some((r) => selectors(r).includes(target) && parseFloat(value(r.body, property)) >= 44);
  const links = ['a.brand', '.auth-card a:not(.wide)'];
  for (const target of ['button', 'input', 'select', '.primary', '.secondary', ...links])
    assert.ok(reaches(target, 'min-height'), `${target} : hauteur`);
  for (const target of ['.close', '.toast-close', '.nav-arrow', '.task .remove', ...links])
    assert.ok(reaches(target, 'min-width'), `${target} : largeur`);
  // Sur tous les boutons, min-width écraserait ceux de .actions sous leur texte (planning administrateur).
  assert.ok(!reaches('button', 'min-width'));
});

test('Aucune autre règle ne fait passer un bouton ou un champ sous 44 px', () => {
  // Un sélecteur plus précis, avec son propre min-*, l'emporterait sur la règle commune.
  // Seul le dernier élément du sélecteur compte : « .selectable > strong » vise le numéro, pas le bouton.
  const names = /^(button|input|select)\b|-btn\b|\.(close|remove|nav-arrow|filter-pill|selectable)\b/;
  const target = (selector) => selector.split(/[\s>+~]+/).at(-1);
  for (const file of readdirSync(new URL('../src/app/styles/', import.meta.url))) {
    for (const { selector, body } of rules(read(`src/app/styles/${file}`))) {
      if (!selectors({ selector }).some((s) => names.test(target(s)))) continue;
      for (const property of ['min-width', 'min-height']) {
        const size = value(body, property);
        if (size?.endsWith('px'))
          assert.ok(parseFloat(size) >= 44, `${file} : ${selector} ${property} ${size}`);
      }
    }
  }
});

test('touch.css est importée en dernier', () => {
  const imports = [...read('src/app/globals.css').matchAll(/@import '\.\/styles\/([\w-]+\.css)'/g)];
  assert.equal(imports.at(-1)[1], 'touch.css');
});
