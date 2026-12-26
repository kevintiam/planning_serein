/**
 * Réinitialisation par l'administrateur (R6) et changement du mot de passe provisoire (R7) :
 * vraies routes et vraie transaction sur un PostgreSQL embarqué (PGlite). Une étape par ligne
 * de la matrice du plan ; les étapes se suivent sur le même participant.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { planningDb } from './helpers/planning-db.mjs';
import { sha256, hashPassword, verifyPassword } from '../src/lib/crypto.js';
import { isValidPassword } from '../src/lib/validation.js';

/** Appelle une route comme le navigateur ; params = segments dynamiques de l'adresse. */
async function call(handler, { method = 'POST', url = '/api', body, token, headers = {}, params = {} } = {}) {
  const request = new NextRequest('http://localhost' + url, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { cookie: `planning_session=${token}` } : {}),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const response = await handler(request, { params: Promise.resolve(params) });
  return {
    status: response.status,
    data: await response.json(),
    cache: response.headers.get('cache-control'),
    token: response.cookies.get('planning_session')?.value,
  };
}

// 16 caractères sans 0, O, 1, I ni L, en 4 groupes de 4.
const PROVISIONAL = /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/;
const OLD = 'ancien-mot-de-passe';
const NEW = 'nouvelle phrase de passe';
const INCORRECT = 'Courriel ou mot de passe incorrect.';

test('Réinitialisation par l’administrateur, puis changement obligatoire du provisoire', async (t) => {
  const db = await planningDb();
  try {
    const { prisma, team } = db;
    const reset = (await import('../src/app/api/members/[id]/password/route.js')).POST;
    const login = (await import('../src/app/api/auth/login/route.js')).POST;
    const change = (await import('../src/app/api/auth/password/route.js')).POST;
    const me = (await import('../src/app/api/auth/me/route.js')).GET;
    const { temporaryPassword } = await import('../src/lib/password-reset.js');

    const a = await team();
    const b = await team();
    const { email } = a.participant;
    await prisma.user.update({
      where: { id: a.participant.id },
      data: { password_hash: await hashPassword(OLD) },
    });
    // Un second appareil connecté : toutes les sessions doivent être fermées.
    await prisma.session.create({
      data: {
        token_hash: sha256('second-appareil'),
        user_id: a.participant.id,
        expires_at: new Date(Date.now() + 60_000),
      },
    });

    const resetFor = (who, id) =>
      call(reset, { token: who?.token, url: `/api/members/${id}/password`, params: { id } });
    const signIn = (password, headers) => call(login, { body: { email, password }, headers });
    const replace = (password, newPassword, headers) =>
      call(change, { body: { email, password, newPassword }, headers });
    const account = (id = a.participant.id) => prisma.user.findUnique({ where: { id } });
    const sessions = (id = a.participant.id) => prisma.session.count({ where: { user_id: id } });
    const attempts = async (key) =>
      (await prisma.rateLimit.findUnique({ where: { key: sha256(key) } }))?.attempts;
    // Chaque étape repart de compteurs vides : seules ses propres tentatives comptent.
    t.beforeEach(() => prisma.rateLimit.deleteMany());
    let provisional;

    await t.test('Provisoire : aléa cryptographique, format lisible, valide pour isValidPassword', () => {
      const samples = Array.from({ length: 50 }, temporaryPassword);
      for (const sample of samples) {
        assert.match(sample, PROVISIONAL);
        assert.ok(isValidPassword(sample));
      }
      assert.equal(new Set(samples).size, samples.length);
    });

    await t.test('Appelant non administrateur ou sans session : 403, 401, rien ne change', async () => {
      assert.equal((await resetFor(b.participant, a.participant.id)).status, 403);
      assert.equal((await resetFor(null, a.participant.id)).status, 401);
      assert.equal((await account()).must_change_password, false);
      assert.equal(await sessions(), 2);
    });

    await t.test('Cible refusée : même 404 ; identifiant mal formé : 400', async () => {
      for (const id of [b.participant.id, a.admin.id, b.admin.id, randomUUID()]) {
        const refused = await resetFor(a.admin, id);
        assert.equal(refused.status, 404);
        assert.deepEqual(refused.data, { error: 'Participant introuvable.' });
      }
      assert.equal((await resetFor(a.admin, 'pas-un-uuid')).status, 400);
      for (const who of [b.participant, a.admin, b.admin]) {
        assert.equal((await account(who.id)).must_change_password, false);
        assert.equal(await sessions(who.id), 1);
      }
      assert.ok(await verifyPassword(OLD, (await account()).password_hash));
    });

    await t.test(
      'Réinitialisation : provisoire renvoyé une fois, sessions fermées, rien d’autre ne change',
      async () => {
        const before = await account();
        const declarations = await prisma.declaration.count({ where: { user_id: a.participant.id } });
        const result = await resetFor(a.admin, a.participant.id);
        assert.equal(result.status, 200);
        assert.equal(result.cache, 'no-store');
        assert.match(result.data.password, PROVISIONAL);
        provisional = result.data.password;

        const after = await account();
        assert.equal(after.must_change_password, true);
        assert.notEqual(after.password_hash, before.password_hash);
        assert.ok(!after.password_hash.includes(provisional));
        assert.ok(await verifyPassword(provisional, after.password_hash));
        for (const field of ['name', 'email', 'role', 'team_id']) assert.equal(after[field], before[field]);
        assert.equal(after.created_at.getTime(), before.created_at.getTime());
        assert.equal(await prisma.declaration.count({ where: { user_id: a.participant.id } }), declarations);
        assert.equal(await sessions(), 0);
        assert.equal(await sessions(a.admin.id), 1);
        // L'appareil déjà connecté reçoit 401 à sa requête suivante (renvoi existant vers la connexion).
        assert.equal((await call(me, { method: 'GET', token: a.participant.token })).status, 401);
      },
    );

    await t.test('Connexion avec le provisoire : changement demandé, aucun cookie ni session', async () => {
      const result = await signIn(provisional);
      assert.equal(result.status, 200);
      assert.deepEqual(result.data, { passwordChangeRequired: true });
      assert.equal(result.token, undefined);
      assert.equal(await sessions(), 0);
      // L'ancien mot de passe ne fonctionne plus.
      assert.deepEqual(await signIn(OLD), {
        status: 401,
        data: { error: INCORRECT },
        cache: null,
        token: undefined,
      });
    });

    await t.test(
      'Changement refusé : identique au provisoire ou longueur invalide, rien ne change',
      async () => {
        const same = await replace(provisional, provisional);
        assert.equal(same.status, 400);
        assert.equal(same.data.error, 'Choisissez un mot de passe différent du mot de passe provisoire.');
        for (const invalid of ['trop court', 'x'.repeat(129), undefined]) {
          assert.deepEqual((await replace(provisional, invalid)).data, {
            error: 'Utilisez de 12 à 128 caractères.',
          });
        }
        // Données invalides : aucune tentative n'est comptée.
        assert.equal(await attempts('login:' + email), undefined);
        assert.equal((await account()).must_change_password, true);
        assert.ok(await verifyPassword(provisional, (await account()).password_hash));
        assert.equal(await sessions(), 0);
      },
    );

    await t.test('Abus : provisoire faux, puis limites partagées avec la connexion', async () => {
      assert.deepEqual((await replace('FAUX-PROV-ISOI-RE22', NEW)).data, { error: INCORRECT });
      assert.equal(await attempts('login:' + email), 1);
      // Dix tentatives par courriel, comptées ensemble par la connexion et le changement.
      await prisma.rateLimit.update({ where: { key: sha256('login:' + email) }, data: { attempts: 10 } });
      assert.equal((await replace(provisional, NEW)).status, 429);
      assert.equal((await signIn(provisional)).status, 429);
      // Cent tentatives par adresse IP, même compteur que la connexion.
      await prisma.rateLimit.deleteMany();
      const ip = { 'x-forwarded-for': '203.0.113.7' };
      await signIn(provisional, ip);
      assert.equal(await attempts('login-ip:203.0.113.7'), 1);
      await prisma.rateLimit.update({
        where: { key: sha256('login-ip:203.0.113.7') },
        data: { attempts: 100 },
      });
      assert.equal((await replace(provisional, NEW, ip)).status, 429);
      assert.equal((await account()).must_change_password, true);
      assert.equal(await sessions(), 0);
    });

    await t.test(
      'Nouvelle réinitialisation avant usage : seul le dernier provisoire fonctionne',
      async () => {
        const first = provisional;
        provisional = (await resetFor(a.admin, a.participant.id)).data.password;
        assert.notEqual(provisional, first);
        assert.equal((await signIn(first)).status, 401);
        assert.deepEqual((await replace(first, NEW)).data, { error: INCORRECT });
        assert.deepEqual((await signIn(provisional)).data, { passwordChangeRequired: true });
      },
    );

    await t.test(
      'Changement réussi : session ouverte, indicateur faux, seul le nouveau est valable',
      async () => {
        const result = await replace(provisional, NEW);
        assert.equal(result.status, 200);
        assert.deepEqual(result.data, {
          user: {
            id: a.participant.id,
            name: a.participant.name,
            email,
            role: 'participant',
            team_id: a.id,
            team_name: a.id,
          },
        });
        assert.ok(result.token);
        assert.equal((await call(me, { method: 'GET', token: result.token })).data.user.id, a.participant.id);
        assert.equal((await account()).must_change_password, false);
        assert.equal(await sessions(), 1);

        // Plus tard : le provisoire est refusé, le nouveau ouvre directement une session.
        assert.equal((await signIn(provisional)).status, 401);
        const again = await signIn(NEW);
        assert.equal(again.status, 200);
        assert.equal(again.data.user.role, 'participant');
        assert.ok(again.token);
      },
    );

    await t.test('Réinitialisation pendant une connexion : l’ancien mot de passe n’ouvre rien', async () => {
      const { createLoginSession } = await import('../src/lib/auth.js');
      const c = await team();
      // Compte lu et mot de passe vérifié par la connexion, puis réinitialisation avant la session.
      const verified = await account(c.participant.id);
      assert.equal((await resetFor(c.admin, c.participant.id)).status, 200);
      assert.equal(await createLoginSession(verified), null);
      // Même refus si seul le hachage a changé (scripts/reset-password.mjs) ; le compte à jour, lui, se connecte.
      await prisma.user.update({
        where: { id: c.participant.id },
        data: { must_change_password: false, password_hash: 'nouveau' },
      });
      assert.equal(await createLoginSession(verified), null);
      assert.equal(await sessions(c.participant.id), 0);
      assert.ok(await createLoginSession(await account(c.participant.id)));
      assert.equal(await sessions(c.participant.id), 1);
    });

    await t.test('Changement sans réinitialisation en attente : 400, rien ne change', async () => {
      const result = await replace(NEW, 'encore une autre phrase');
      assert.equal(result.status, 400);
      assert.equal(result.data.error, 'Aucun changement de mot de passe n’est demandé pour ce compte.');
      assert.ok(await verifyPassword(NEW, (await account()).password_hash));
      assert.equal(await sessions(), 2);
    });
  } finally {
    await db.close();
  }
});
