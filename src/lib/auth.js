/**
 * @module lib/auth
 * @description Sessions : création, lecture du cookie, contrôle des rôles et limite de tentatives.
 *
 * - requireUser(request, role) : routes API → { user } ou { error } (réponse 401/403 prête).
 * - pageUser(role, path)       : pages serveur → utilisateur, ou redirection.
 * - createSession(userId)      : crée la ligne Session et renvoie le jeton du cookie.
 * - verifyLogin(request, …)    : limites de la connexion puis courriel + mot de passe → { user } ou { error }.
 * - signedIn(user, token)      : réponse { user } d'une connexion réussie, avec le cookie de session.
 * - isRateLimited(key, max)    : compteur anti force brute (table RateLimit).
 * - clientIp(request)          : adresse IP du client (derrière un proxy de confiance).
 * - purgeExpired()             : supprime sessions expirées et compteurs échus.
 */

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { loginPath } from '@/domain/addresses.js';
import { prisma } from '@/lib/prisma.js';
import { sha256, randomToken, verifyPassword, getDummyHash } from '@/lib/crypto.js';

/** Nom du cookie de session. */
export const COOKIE_NAME = 'planning_session';

/** Durée d'une session : 7 jours. */
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Options du cookie de session.
 * httpOnly : illisible par le JavaScript du navigateur ; sameSite lax : bloque les POST venant d'autres sites.
 * @param {number} maxAge - durée en secondes (0 = effacer le cookie)
 */
export const cookieOptions = (maxAge = SESSION_DURATION_MS / 1000) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge,
});

/**
 * Crée une session de 7 jours. Le jeton en clair part dans le cookie ;
 * seule son empreinte est stockée en base.
 * @param {string} userId
 * @param {Object} db - client Prisma ou transaction en cours
 * @returns {Promise<string>} le jeton à mettre dans le cookie
 */
export async function createSession(userId, db = prisma) {
  const token = randomToken();
  await db.session.create({
    data: {
      token_hash: sha256(token),
      user_id: userId,
      expires_at: new Date(Date.now() + SESSION_DURATION_MS),
    },
  });
  return token;
}

/**
 * Session d'une connexion, seulement si le compte est resté tel que verifyLogin l'a lu. La comparaison bcrypt
 * dure ≈ 0,25 s : une réinitialisation validée entre-temps a fermé les sessions, et l'ancien mot de passe ne doit
 * pas en rouvrir une. La mise à jour sans effet verrouille la ligne : l'une passe entièrement après l'autre.
 * @param {{ id: string, password_hash: string }} user - utilisateur lu par verifyLogin, sans changement demandé
 * @returns {Promise<string|null>} le jeton, ou null si le mot de passe vérifié n'est plus valable
 */
export function createLoginSession(user) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({
      where: { id: user.id, password_hash: user.password_hash, must_change_password: false },
      data: { must_change_password: false },
    });
    return count ? createSession(user.id, tx) : null;
  });
}

/**
 * Contrôle commun à la connexion et au changement du mot de passe provisoire : mêmes compteurs.
 * 1. Limites sur 15 minutes : 10 par courriel (force brute sur un compte) et 100 par adresse IP
 *    (même mot de passe essayé sur beaucoup de comptes ; large pour un réseau partagé).
 * 2. Utilisateur + mot de passe, avec une comparaison factice si le courriel est inconnu.
 * @param {Request} request
 * @param {string} email - déjà en minuscules et sans espaces
 * @param {string} password
 * @returns {Promise<{ user?: Object, error?: NextResponse }>} user (avec team.name), ou réponse 429/401 prête.
 */
export async function verifyLogin(request, email, password) {
  const ip = clientIp(request);
  if ((await isRateLimited('login:' + email, 10)) || (ip && (await isRateLimited('login-ip:' + ip, 100)))) {
    return {
      error: NextResponse.json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' }, { status: 429 }),
    };
  }
  const user = await prisma.user.findUnique({
    where: { email },
    include: { team: { select: { name: true } } },
  });
  const passwordOk = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !passwordOk) {
    // Message générique : on ne dit pas si c'est le courriel ou le mot de passe qui est faux.
    return { error: NextResponse.json({ error: 'Courriel ou mot de passe incorrect.' }, { status: 401 }) };
  }
  return { user };
}

/**
 * Réponse d'une connexion réussie (connexion, ou changement du mot de passe provisoire) :
 * { user } et cookie de session. Fait d'abord le ménage des lignes expirées, sans bloquer en cas d'échec.
 * @param {Object} user - utilisateur lu par verifyLogin (avec team.name)
 * @param {string} token - jeton renvoyé par createSession
 * @returns {Promise<NextResponse>}
 */
export async function signedIn(user, token) {
  await purgeExpired().catch((error) =>
    console.error('Erreur lors du ménage des sessions :', error.code || error.name),
  );
  const response = NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      team_id: user.team_id,
      team_name: user.team.name,
    },
  });
  response.cookies.set(COOKIE_NAME, token, cookieOptions());
  return response;
}

/**
 * Retrouve l'utilisateur lié à un jeton de session.
 * @returns {Promise<Object|null>} { id, team_id, name, email, role, team_name }, ou null.
 */
async function getUserFromToken(token) {
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token_hash: sha256(token) },
    include: {
      user: {
        select: {
          id: true,
          team_id: true,
          name: true,
          email: true,
          role: true,
          team: { select: { name: true } },
        },
      },
    },
  });

  // Session inexistante ou expirée
  if (!session || session.expires_at <= new Date()) return null;

  const { team, ...user } = session.user;
  return { ...user, team_name: team.name };
}

/**
 * Vérifie la session d'une requête API.
 * @param {import("next/server").NextRequest} request
 * @param {'admin'|'participant'} [role] - rôle exigé (facultatif)
 * @returns {Promise<{ user?: Object, error?: NextResponse }>}
 */
export async function requireUser(request, role) {
  const user = await getUserFromToken(request.cookies.get(COOKIE_NAME)?.value);
  if (!user) {
    return { error: NextResponse.json({ error: 'Veuillez vous connecter.' }, { status: 401 }) };
  }
  if (role && user.role !== role) {
    const message = role === 'admin' ? 'Accès administrateur requis.' : 'Accès réservé aux participants.';
    return { error: NextResponse.json({ error: message }, { status: 403 }) };
  }
  return { user };
}

/**
 * Protège une page serveur. Le retour à la vue demandée reste soumis au contrôle de rôle.
 * @param {'admin'|'participant'} [role]
 * @param {string} [path] chemin complet si une vue est demandée
 */
export async function pageUser(role, path) {
  const user = await getUserFromToken((await cookies()).get(COOKIE_NAME)?.value);
  if (!user) redirect(loginPath(path));
  if (role && user.role !== role) redirect(user.role === 'admin' ? '/admin' : '/participant');
  return user;
}

/**
 * Compte une tentative pour `key` sur une fenêtre de 15 minutes.
 *
 * Une seule requête SQL atomique (INSERT … ON CONFLICT DO UPDATE … RETURNING) :
 * lire le compteur puis l'écrire en deux temps laisserait des requêtes simultanées
 * lire la même valeur et contourner la limite. Ici, PostgreSQL incrémente ligne par ligne.
 * - aucun compteur : création à 1, fenêtre de 15 minutes ;
 * - fenêtre écoulée : retour à 1 et nouvelle fenêtre ;
 * - sinon : +1, fenêtre inchangée.
 * @param {string} key - par exemple « login:courriel »
 * @param {number} max - nombre de tentatives autorisées
 * @returns {Promise<boolean>} true si la limite est dépassée.
 */
export async function isRateLimited(key, max) {
  const [{ attempts }] = await prisma.$queryRaw`
    INSERT INTO rate_limits (key, attempts, reset_at)
    VALUES (${sha256(key)}, 1, now() + interval '15 minutes')
    ON CONFLICT (key) DO UPDATE SET
      attempts = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.attempts + 1 END,
      reset_at = CASE
        WHEN rate_limits.reset_at <= now() THEN now() + interval '15 minutes'
        ELSE rate_limits.reset_at
      END
    RETURNING attempts`;
  return attempts > max;
}

/**
 * Adresse IP du client, pour limiter les tentatives par IP (et pas seulement par courriel).
 * - x-real-ip : posé par Vercel et par les reverse proxies (nginx : proxy_set_header X-Real-IP $remote_addr) ;
 * - sinon la DERNIÈRE valeur de x-forwarded-for, celle ajoutée par le proxy juste devant Next.js :
 *   les premières valeurs de la liste peuvent être inventées par le client.
 * Fiable seulement derrière un proxy de confiance (Vercel le garantit). Sans en-tête
 * (développement local, tests) : null, et la limite par IP est ignorée.
 * @param {Request} request
 * @returns {string|null}
 */
export function clientIp(request) {
  const real = request.headers.get('x-real-ip')?.trim();
  if (real) return real;
  const last = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return last || null;
}

/**
 * Ménage : supprime les sessions expirées et les compteurs de tentatives échus.
 * Appelée après chaque connexion réussie, sans tâche planifiée : les deux tables restent petites.
 * Sans effet fonctionnel : ces lignes étaient déjà ignorées (même règle « <= maintenant »).
 */
export async function purgeExpired() {
  const now = new Date();
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { expires_at: { lte: now } } }),
    prisma.rateLimit.deleteMany({ where: { reset_at: { lte: now } } }),
  ]);
}
