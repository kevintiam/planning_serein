/** Mise en page sur ordinateur et écran bas : tâches lisibles dans une case étroite, barre latérale accessible. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { read, rule } from './helpers/css.mjs';

test('Case du mois : l’heure passe sous l’activité, jamais une lettre par ligne', () => {
  assert.match(rule('src/app/styles/tasks.css', '', '.task-header'), /flex-wrap:\s*wrap/);
  // Une règle « .task span » l'emporterait sur la pastille, le badge et le nom (tasks.css).
  assert.doesNotMatch(read('src/app/styles/calendar.css'), /\.task span/);
});

test('Barre latérale : défile quand l’écran est trop bas', () => {
  assert.match(rule('src/app/styles/sidebar.css', '', '.sidebar'), /overflow-y:\s*auto/);
});
