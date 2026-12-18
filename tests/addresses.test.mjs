/**
 * Tests purs des adresses de l'espace connecté (src/domain/addresses.js) :
 * chaque ligne de la matrice du plan qui concerne la lecture d'une adresse,
 * y compris la décision de rediriger (redirect) que les pages appliquent.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveView, viewPath, SECTIONS } from '../src/domain/addresses.js';

// 18 décembre 2026 à midi à Ottawa : le mois courant est 2026-12.
const NOW = new Date('2026-12-18T17:00:00Z');

/** L'adresse lue n'est pas complète : la page redirige vers `path`. */
function assertRedirect(role, segments, path) {
  const view = resolveView(role, segments, NOW);
  assert.deepEqual({ path: view.path, redirect: view.redirect }, { path, redirect: true }, String(segments));
}

test('Adresse complète : section et mois lus tels quels, sans redirection', () => {
  assert.deepEqual(resolveView('participant', ['planning', '2026-11'], NOW), {
    section: 'planning',
    month: '2026-11',
    path: '/participant/planning/2026-11',
    redirect: false,
  });
  for (const [role, sections] of Object.entries(SECTIONS)) {
    for (const section of sections) {
      const view = resolveView(role, [section, '2027-01'], NOW);
      assert.deepEqual(view, {
        section,
        month: '2027-01',
        path: `/${role}/${section}/2027-01`,
        redirect: false,
      });
    }
  }
});

test('Mois absent ou adresse vide : mois courant d’Ottawa, section par défaut si elle manque aussi', () => {
  assertRedirect('participant', ['disponibilites'], '/participant/disponibilites/2026-12');
  // /admin et /participant : params.vue vaut undefined.
  assert.deepEqual(resolveView('admin', undefined, NOW), {
    section: 'planning',
    month: '2026-12',
    path: '/admin/planning/2026-12',
    redirect: true,
  });
  assertRedirect('participant', undefined, '/participant/disponibilites/2026-12');
  assertRedirect('participant', [], '/participant/disponibilites/2026-12');
});

test('Mois invalide : mois courant, section conservée', () => {
  for (const month of ['2026-13', 'abc', '2026-1', '1999-12', '2026-00']) {
    assertRedirect('admin', ['equipe', month], '/admin/equipe/2026-12');
  }
});

test('Section inconnue ou d’un autre rôle : section par défaut du rôle, mois conservé', () => {
  assertRedirect('admin', ['foo', '2026-12'], '/admin/planning/2026-12');
  assertRedirect('participant', ['equipe', '2026-12'], '/participant/disponibilites/2026-12');
  assertRedirect('admin', ['disponibilites', '2026-10'], '/admin/planning/2026-10');
});

test('Segments en trop : ignorés, avec redirection', () => {
  assertRedirect('admin', ['planning', '2026-12', 'x'], '/admin/planning/2026-12');
  // Un segment encodé contenant « / » ne passe pas pour la forme complète.
  assertRedirect('admin', ['planning/2026-12'], '/admin/planning/2026-12');
});

test('Mois courant au changement de mois : encore novembre à Ottawa le 1er décembre à 03:00 UTC', () => {
  const view = resolveView('participant', undefined, new Date('2026-12-01T03:00:00Z'));
  assert.equal(view.path, '/participant/disponibilites/2026-11');
});

test('viewPath construit la forme complète, celle que resolveView rend', () => {
  assert.equal(viewPath('admin', 'equipe', '2026-12'), '/admin/equipe/2026-12');
  assert.equal(viewPath('participant', 'planning', '2027-01'), '/participant/planning/2027-01');
  // Une forme complète se relit à l'identique, sans redirection : pas de boucle.
  const view = resolveView('admin', ['equipe', '2026-12'], NOW);
  assert.equal(view.path, viewPath('admin', view.section, view.month));
  assert.equal(resolveView('admin', view.path.split('/').slice(2), NOW).redirect, false);
});
