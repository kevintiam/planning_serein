/**
 * @module lib/push/sender
 * @description Envoi des notifications (AD-1, AD-3, AD-5, AD-8) : seul module qui appelle web-push.
 * Seules les routes API (publication, déclaration, passage périodique) l'appellent, en runtime Node.
 *
 * - sendSoon(jobIds)         : envoi immédiat juste après la réponse (after()) ; hors contexte de requête,
 *                              une ligne de journal, et le passage périodique reprendra les livraisons.
 * - deliverJob(jobId)        : envoie les livraisons non terminées d'un envoi.
 * - deliverPending(deadline) : passage périodique : toutes les livraisons non terminées, par lots, sans
 *                              lancer de lot après deadline ; puis purge des envois échus depuis 30 jours.
 * - setTransport(overrides)  : remplace le service push et son délai (tests seulement).
 *
 * Chaque tentative réserve sa livraison par un seul UPDATE … RETURNING (bail de 2 minutes) : deux passages
 * simultanés n'envoient jamais la même livraison. Sans clé VAPID côté serveur, rien n'est tenté.
 * Journaux : codes et compteurs seulement, jamais d'endpoint, de clé ni de contenu.
 */

import * as webpush from 'web-push';
import { after } from 'next/server';
import { prisma } from '@/lib/prisma.js';

/** Au plus 10 envois simultanés : un lot = 10 livraisons envoyées en parallèle. */
const BATCH = 10;
/** Budget de l'envoi immédiat : pas de nouveau lot après 20 s. */
const IMMEDIATE_BUDGET_MS = 20_000;
/** Les envois échus depuis plus de 30 jours sont purgés (leurs livraisons suivent, en cascade). */
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
/** Statuts non terminés : la livraison peut encore partir. */
const PENDING = ['en_attente', 'echec_temporaire'];

/** Service push réel : web-push 4.0.0 ; 10 s au plus par requête. */
const defaults = {
  send: (subscription, payload, options) => webpush.sendNotification(subscription, payload, options),
  timeoutMs: 10_000,
};
let transport = defaults;

/**
 * Tests seulement : remplace l'envoi (faux service push) ou le délai par requête. Sans argument, rétablit
 * web-push. send(subscription, payload, options) résout { statusCode } (2xx) ou rejette une erreur portant
 * statusCode (réponse du service push) ou non (réseau).
 * @param {{ send?: Function, timeoutMs?: number }} [overrides]
 */
export function setTransport(overrides = {}) {
  transport = { ...defaults, ...overrides };
}

/** Clés VAPID lues côté serveur à chaque passage ; null si l'une manque (prévisualisations comprises). */
export function vapidDetails() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { subject, publicKey, privateKey } : null;
}

/** Options de web-push : clés, TTL (secondes restantes jusqu'à l'échéance) et délai du socket. */
export function pushOptions(vapid, ttl) {
  return { vapidDetails: vapid, TTL: ttl, timeout: transport.timeoutMs };
}

/**
 * Suite donnée à une réponse du service push (statusCode absent : erreur réseau ou délai dépassé).
 * @returns {'envoyee'|'disparu'|'echec_temporaire'|'abandonnee'} disparu = 404/410 : abonnement à supprimer
 */
export function outcome(statusCode) {
  if (statusCode === undefined) return 'echec_temporaire';
  if (statusCode >= 200 && statusCode < 300) return 'envoyee';
  if (statusCode === 404 || statusCode === 410) return 'disparu';
  if (statusCode === 429 || statusCode >= 500) return 'echec_temporaire';
  return 'abandonnee';
}

/** Rejette après ms : une requête qui ne répond pas compte comme un échec temporaire. */
function withTimeout(promise, ms) {
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('Délai dépassé'), { code: 'ETIMEDOUT' })), ms);
  });
  return Promise.race([promise, expired]).finally(() => clearTimeout(timer));
}

/**
 * Abandonne, sans envoi, les livraisons non terminées et non réservées dont l'envoi est échu ou dont
 * l'abonnement a été supprimé (endpoint vide). jobId null : toutes les livraisons.
 * @returns {Promise<number>} nombre de livraisons abandonnées
 */
function sweep(jobId) {
  return prisma.$executeRaw`
    UPDATE notification_deliveries d
    SET statut = 'abandonnee', abandoned_at = now(), reserved_until = NULL
    FROM notification_jobs j
    WHERE d.job_id = j.id AND d.statut IN ('en_attente', 'echec_temporaire')
      AND (d.reserved_until IS NULL OR d.reserved_until < now())
      AND (j.expire_at <= now() OR d.endpoint IS NULL)
      AND (${jobId}::uuid IS NULL OR d.job_id = ${jobId}::uuid)`;
}

/** Prochain lot : livraisons non terminées, jamais tentées comprises, dont le bail est vide ou passé. */
function candidates(jobId) {
  return prisma.$queryRaw`
    SELECT id FROM notification_deliveries
    WHERE statut IN ('en_attente', 'echec_temporaire')
      AND (reserved_until IS NULL OR reserved_until < now())
      AND (${jobId}::uuid IS NULL OR job_id = ${jobId}::uuid)
    ORDER BY created_at, id
    LIMIT ${BATCH}`;
}

/**
 * Réservation atomique : un seul UPDATE … RETURNING, bail de 2 minutes. Une livraison déjà réservée par
 * un autre passage, ou terminée entre-temps, n'est pas rendue. Une fonction arrêtée en cours de route
 * libère sa livraison à la fin du bail.
 */
async function reserve(id) {
  const [row] = await prisma.$queryRaw`
    UPDATE notification_deliveries
    SET attempts = attempts + 1, reserved_until = now() + interval '2 minutes'
    WHERE id = ${id}::uuid AND statut IN ('en_attente', 'echec_temporaire')
      AND (reserved_until IS NULL OR reserved_until < now())
    RETURNING id, job_id, endpoint`;
  return row ?? null;
}

/** L'abonnement appartient encore à un compte de l'équipe visé par l'envoi (RA P2). */
function inAudience(job, subscription) {
  if (subscription.user.team_id !== job.team_id) return false;
  if (job.audience === 'tous_sauf_auteur') return subscription.user_id !== job.author_id;
  if (job.audience === 'participants') return subscription.user.role === 'participant';
  if (job.audience === 'administrateur') return subscription.user.role === 'admin';
  return false;
}

/**
 * Enregistre la suite d'une tentative, seulement si la livraison n'est pas déjà terminée.
 * - envoyee : sent_at, et last_success_at de l'abonnement ;
 * - echec_temporaire : le bail reste posé, la livraison n'est pas retentée dans ce passage ;
 * - abandonnee : abandoned_at ; sur 404/410, l'abonnement est supprimé (AD-4).
 * Aucun échec n'est signalé à l'administrateur (C10, D2).
 * @returns {Promise<'sent'|'retried'|'abandoned'>} compteur à incrémenter
 */
async function record(delivery, result, statusCode = null) {
  const now = new Date();
  const where = { id: delivery.id, statut: { in: PENDING } };
  const last_status_code = statusCode;
  if (result === 'envoyee') {
    await prisma.notificationDelivery.updateMany({
      where,
      data: { statut: 'envoyee', sent_at: now, last_status_code, reserved_until: null },
    });
    await prisma.pushSubscription.updateMany({
      where: { endpoint: delivery.endpoint },
      data: { last_success_at: now },
    });
    return 'sent';
  }
  if (result === 'echec_temporaire') {
    await prisma.notificationDelivery.updateMany({
      where,
      data: { statut: 'echec_temporaire', last_status_code },
    });
    return 'retried';
  }
  await prisma.notificationDelivery.updateMany({
    where,
    data: { statut: 'abandonnee', abandoned_at: now, last_status_code, reserved_until: null },
  });
  if (result === 'disparu')
    await prisma.pushSubscription.deleteMany({ where: { endpoint: delivery.endpoint } });
  return 'abandoned';
}

/** Envoi lu une seule fois par passage (cache), avec ce qu'il faut pour vérifier l'audience. */
function jobOf(jobs, id) {
  if (!jobs.has(id)) {
    jobs.set(
      id,
      prisma.notificationJob.findUnique({
        where: { id },
        select: { team_id: true, author_id: true, audience: true, payload: true, expire_at: true },
      }),
    );
  }
  return jobs.get(id);
}

/** Une tentative : réservation, vérifications (échéance, abonnement, audience), envoi, puis statut. */
async function attempt(id, vapid, jobs) {
  const delivery = await reserve(id);
  if (!delivery) return null;
  const job = await jobOf(jobs, delivery.job_id);
  const remaining = job ? job.expire_at.getTime() - Date.now() : 0;
  if (!delivery.endpoint || remaining <= 0) return record(delivery, 'abandonnee');

  const subscription = await prisma.pushSubscription.findUnique({
    where: { endpoint: delivery.endpoint },
    select: {
      endpoint: true,
      p256dh: true,
      auth: true,
      user_id: true,
      user: { select: { team_id: true, role: true } },
    },
  });
  if (!subscription || !inAudience(job, subscription)) return record(delivery, 'abandonnee');

  // Contenu rédigé à l'inscription, renvoyé dans son ordre, sans rien d'autre (C5).
  const { type, title, body, url, tag } = job.payload;
  const payload = JSON.stringify({ type, title, body, url, tag });
  const target = {
    endpoint: subscription.endpoint,
    keys: { p256dh: subscription.p256dh, auth: subscription.auth },
  };
  const ttl = Math.floor(remaining / 1000);
  let statusCode;
  try {
    const response = await withTimeout(
      transport.send(target, payload, pushOptions(vapid, ttl)),
      transport.timeoutMs,
    );
    statusCode = response?.statusCode ?? 201;
  } catch (error) {
    statusCode = typeof error?.statusCode === 'number' ? error.statusCode : undefined;
    // Sans réponse (réseau, délai, ou erreur locale de web-push : clés VAPID ou sujet invalides) :
    // une ligne, code seulement, pour qu'une configuration fausse ne reste pas invisible.
    if (statusCode === undefined) console.error('Notification non envoyée :', error?.code || error?.name);
  }
  return record(delivery, outcome(statusCode), statusCode ?? null);
}

/**
 * Traite par lots les livraisons non terminées (d'un envoi, ou toutes) jusqu'à épuisement ou jusqu'à
 * deadline : aucun lot ne part après. Une erreur sur une livraison est journalisée (code seulement) ;
 * son bail la met de côté jusqu'au passage suivant.
 */
async function run(jobId, deadline) {
  const counts = { sent: 0, retried: 0, abandoned: 0 };
  const vapid = vapidDetails();
  if (!vapid) return counts;
  counts.abandoned += await sweep(jobId);
  const jobs = new Map();
  while (Date.now() < deadline) {
    const batch = await candidates(jobId);
    if (!batch.length) break;
    const results = await Promise.all(
      batch.map(({ id }) =>
        attempt(id, vapid, jobs).catch((error) => {
          console.error('Erreur d’envoi d’une notification :', error.code || error.name);
          return null;
        }),
      ),
    );
    for (const result of results) if (result) counts[result] += 1;
  }
  return counts;
}

/**
 * Envoie les livraisons d'un envoi (envoi immédiat).
 * @param {number} [deadline] - instant (ms) après lequel aucun lot n'est lancé
 * @returns {Promise<{ sent: number, retried: number, abandoned: number }>}
 */
export function deliverJob(jobId, deadline = Date.now() + IMMEDIATE_BUDGET_MS) {
  return run(jobId, deadline);
}

/**
 * Passage périodique : toutes les livraisons non terminées, puis purge. Idempotent : un second appel
 * ne renvoie rien de ce qui est parti ou réservé.
 * @param {number} deadline - instant (ms) après lequel aucun lot n'est lancé
 * @returns {Promise<{ sent: number, retried: number, abandoned: number, remaining: number }>}
 */
export async function deliverPending(deadline) {
  const counts = await run(null, deadline);
  await prisma.notificationJob.deleteMany({
    where: { expire_at: { lt: new Date(Date.now() - RETENTION_MS) } },
  });
  const remaining = await prisma.notificationDelivery.count({ where: { statut: { in: PENDING } } });
  return { ...counts, remaining };
}

/**
 * Envoi immédiat, juste après la réponse de la publication ou de la déclaration (after()). Les envois se
 * suivent dans un budget commun ; le passage périodique reprend le reste. Hors contexte de requête (tests,
 * script), after() lève une erreur : une ligne de journal suffit, la livraison reste en attente.
 * @param {string[]} jobIds
 */
export function sendSoon(jobIds) {
  try {
    after(async () => {
      const deadline = Date.now() + IMMEDIATE_BUDGET_MS;
      try {
        for (const jobId of jobIds) await deliverJob(jobId, deadline);
      } catch (error) {
        console.error('Erreur de l’envoi immédiat des notifications :', error.code || error.name);
      }
    });
  } catch {
    console.error('Envoi immédiat indisponible : le passage périodique reprendra les livraisons.');
  }
}
