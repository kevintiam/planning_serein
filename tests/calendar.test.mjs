/** Tests purs : calendrier, validateurs et hachage des mots de passe. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as calendar from '../src/domain/calendar.js';
import { isValidDate, isValidMonth, isValidTime, isValidEmail, isValidUuid } from '../src/lib/validation.js';
import { hashPassword, verifyPassword } from '../src/lib/crypto.js';
import { oldestOpenMonth } from '../src/lib/planning.js';

const { currentMonth, dailyAvailability, monthDays, shiftMonth, todayKey, toggleWeekday } = calendar;

test('Case du jour à l’heure d’Ottawa, cohérente avec le mois courant', () => {
  // 1er décembre 03:00 UTC = 30 novembre 22:00 à Ottawa : la case du 30 novembre est celle du jour.
  assert.equal(todayKey(new Date('2026-12-01T03:00:00Z')), '2026-11-30');
  assert.equal(todayKey(new Date('2026-12-01T05:00:00Z')), '2026-12-01');
  // Heure d'été (UTC−4) et passage d'une année à l'autre.
  assert.equal(todayKey(new Date('2026-07-15T03:59:59Z')), '2026-07-14');
  assert.equal(todayKey(new Date('2027-01-01T04:59:59Z')), '2026-12-31');
  const now = new Date('2026-12-01T03:00:00Z');
  assert.equal(currentMonth(now), todayKey(now).slice(0, 7));
});

test('Mois courant à l’heure d’Ottawa, quel que soit le fuseau de la machine (C17)', () => {
  // 1er décembre 03:00 UTC = 30 novembre 22:00 à Ottawa (UTC−5) : encore novembre.
  assert.equal(currentMonth(new Date('2026-12-01T03:00:00Z')), '2026-11');
  assert.equal(currentMonth(new Date('2026-12-01T04:59:59Z')), '2026-11');
  assert.equal(currentMonth(new Date('2026-12-01T05:00:00Z')), '2026-12');
  // Heure d'été (UTC−4) : le 1er août commence à 04:00 UTC.
  assert.equal(currentMonth(new Date('2026-08-01T03:59:59Z')), '2026-07');
  assert.equal(currentMonth(new Date('2026-08-01T04:00:00Z')), '2026-08');
  // Passage d'une année à l'autre.
  assert.equal(currentMonth(new Date('2027-01-01T04:59:59Z')), '2026-12');
  assert.equal(currentMonth(new Date('2027-01-01T05:00:00Z')), '2027-01');
  // Une seule définition du format de mois : la couche serveur reprend celle du domaine.
  assert.equal(isValidMonth, calendar.isValidMonth);
});

test('Mois terminé : seulement lorsqu’il est fini dans tous les fuseaux (UTC−12)', () => {
  // 1er décembre 05:00 UTC = 30 novembre 17:00 en UTC−12 : novembre est encore ouvert.
  assert.equal(oldestOpenMonth(new Date('2026-12-01T05:00:00Z')), '2026-11');
  // 1er décembre 12:00 UTC = minuit en UTC−12 : novembre est terminé partout.
  assert.equal(oldestOpenMonth(new Date('2026-12-01T12:00:00Z')), '2026-12');
  // Passage d'une année à l'autre.
  assert.equal(oldestOpenMonth(new Date('2027-01-01T11:59:59Z')), '2026-12');
});

test('Calendrier bissextile et passage en janvier', () => {
  assert.equal(monthDays('2028-02').length, 29);
  assert.equal(monthDays('2027-02').length, 28);
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  const mondays = toggleWeekday('2026-11', [], 1);
  assert.deepEqual(mondays, ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
  assert.deepEqual(toggleWeekday('2026-11', mondays, 1), []);
});

test('Validateurs : dates inexistantes, mois, heures, courriels et UUID', () => {
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('2028-02-29'), true);
  assert.equal(isValidMonth('2026-13'), false);
  assert.equal(isValidMonth('2026-02'), true);
  assert.equal(isValidTime('24:00'), false);
  assert.equal(isValidTime('19:30'), true);
  assert.equal(isValidEmail('kevin@lacitec.on.ca'), true);
  assert.equal(isValidEmail('kevin@gmail.com'), true);
  assert.equal(isValidEmail('pas-un-courriel'), false);
  assert.equal(isValidUuid(crypto.randomUUID()), true);
  assert.equal(isValidUuid('pas-un-uuid'), false);
});

test('Disponibilités par jour : déclaration validée et absences', () => {
  const members = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const declarations = [
    { user_id: 'a', confirmed_at: '2026-11-01' },
    { user_id: 'b', confirmed_at: '2026-11-01' },
    { user_id: 'c', confirmed_at: null },
  ];
  const absences = [{ user_id: 'a', day: '2026-11-04' }];
  const counts = dailyAvailability('2026-11', members, declarations, absences);
  assert.equal(counts['2026-11-03'], 2);
  assert.equal(counts['2026-11-04'], 1);
  assert.equal(Object.keys(counts).length, 30);
});

test('bcrypt : format, sel et phrases longues', async () => {
  const hash = await hashPassword('une phrase de passe de test');
  assert.match(hash, /^\$2[aby]\$12\$/);
  assert.ok(!hash.includes('une phrase'));
  assert.equal(await verifyPassword('une phrase de passe de test', hash), true);
  assert.equal(await verifyPassword('autre phrase de passe', hash), false);
  // Au-delà de 72 octets, bcrypt seul tronquerait : le pré-hachage SHA-256 garde toute la phrase.
  const long = 'é'.repeat(40);
  const longHash = await hashPassword(long + 'A');
  assert.equal(await verifyPassword(long + 'A', longHash), true);
  assert.equal(await verifyPassword(long + 'B', longHash), false);
});

test('Génération de calendrier iCal (.ics, RFC 5545)', async () => {
  const { generateIcs } = await import('../src/domain/ics.js');
  const tasks = [
    { id: 't1', day: '2026-11-09', start: '19:00', end: '21:00', title: 'Stories', name: 'Alice' },
  ];
  const ics = generateIcs(tasks, 'Équipe Test', '2026-11');
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('DTSTART:20261109T190000'));
  assert.ok(ics.includes('DTEND:20261109T210000'));
  assert.ok(ics.includes('SUMMARY:[Équipe Test] Stories'));
  assert.ok(ics.includes('END:VCALENDAR'));
});
