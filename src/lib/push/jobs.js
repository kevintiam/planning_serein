/**
 * @module lib/push/jobs
 * @description File d'envoi des notifications (AD-1, AD-5, AD-8) : rédaction du contenu et inscription
 * d'un envoi avec ses livraisons. Rien n'est envoyé ici (voir sender.js).
 *
 * - publicationPayload, conflictPayload, reminderPayload : contenu { type, title, body, url, tag } (AD-3, C5).
 * - enqueuePublication(tx, …) : appelé par POST /api/publish seulement, si le mois n'était pas publié au
 *                               début de sa transaction (AD-6, C2).
 * - enqueueConflicts(tx, …)   : appelé par PUT /api/declarations, un envoi par jour devenu en conflit.
 * - enqueueDueReminders(now)  : appelé par le passage périodique, un rappel par équipe et par mois.
 */

import { randomUUID } from 'node:crypto';
import { prisma } from '@/lib/prisma.js';
import { dayLabel, monthLabel } from '@/domain/calendar.js';
import { dueReminder } from '@/domain/reminder.js';
import { viewPath } from '@/domain/addresses.js';

/** Échéance d'une publication ou d'un conflit : 72 h (relance et TTL s'arrêtent là). */
export const EVENT_LIFETIME_MS = 72 * 60 * 60 * 1000;
const TITLE = 'Planning Serein';

/** Élision devant une voyelle : « d’avril 2027 », « d’octobre 2027 » ; « de novembre 2027 » sinon. */
function ofMonth(month) {
  const label = monthLabel(month);
  return /^[aeiouyàâéèêîôû]/i.test(label) ? `d’${label}` : `de ${label}`;
}

/**
 * Contenu d'une notification de publication, rien de plus (C5).
 * @param {string} month - « AAAA-MM »
 * @param {boolean} first - première publication du mois (schedules.first_published_at encore vide)
 */
export function publicationPayload(month, first) {
  return {
    type: 'publication',
    title: TITLE,
    body: `Le planning ${ofMonth(month)} ${first ? 'est publié' : 'a été mis à jour'}`,
    url: viewPath('participant', 'planning', month),
    tag: `publication:${month}`,
  };
}

/** Rappel mensuel : ouvre la déclaration du mois à remplir. */
export function reminderPayload(month) {
  return {
    type: 'rappel',
    title: TITLE,
    body: `Déclarez vos indisponibilités ${ofMonth(month)}`,
    url: viewPath('participant', 'disponibilites', month),
    tag: `rappel:${month}`,
  };
}

/**
 * Alerte de conflit : nomme le participant et le jour, ni l'activité ni l'horaire (C5).
 * @param {{ id: string, name: string }} participant
 * @param {string} day - « AAAA-MM-JJ »
 */
export function conflictPayload(participant, day) {
  return {
    type: 'conflit',
    title: TITLE,
    body: `Conflit dans le planning : ${participant.name}, ${dayLabel(day)} ${day.slice(0, 4)}`,
    url: viewPath('admin', 'planning', day.slice(0, 7)),
    tag: `conflit:${participant.id}:${day}`,
  };
}

/**
 * Inscrit un envoi et une livraison par abonnement visé à ce moment, dans la transaction de l'appelant.
 * Un abonnement activé plus tard n'a pas de livraison.
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ cle: string, audience: string, teamId: string, authorId?: string|null, payload: object,
 *   expireAt: Date }} job
 * @param {object} recipients - filtre Prisma sur les abonnements de l'équipe, d'accord avec l'audience
 * @returns {Promise<string|null>} identifiant de l'envoi créé, ou null si sa clé existait déjà
 */
async function enqueue(tx, { cle, audience, teamId, authorId = null, payload, expireAt }, recipients) {
  const id = randomUUID();
  // INSERT … ON CONFLICT (cle) DO NOTHING : une clé déjà connue ne crée ni envoi ni livraison.
  const created = await tx.$queryRaw`
    INSERT INTO notification_jobs (id, cle, type, audience, team_id, author_id, payload, expire_at)
    VALUES (${id}::uuid, ${cle}, ${payload.type}, ${audience}, ${teamId}::uuid, ${authorId}::uuid,
            ${JSON.stringify(payload)}::jsonb, ${expireAt.toISOString()}::timestamptz)
    ON CONFLICT (cle) DO NOTHING
    RETURNING id`;
  if (!created.length) return null;

  const subscriptions = await tx.pushSubscription.findMany({ where: recipients, select: { endpoint: true } });
  if (subscriptions.length) {
    await tx.notificationDelivery.createMany({
      data: subscriptions.map(({ endpoint }) => ({ id: randomUUID(), job_id: id, endpoint })),
    });
  }
  return id;
}

/**
 * Publication, sous le verrou du mois. Audience « tous_sauf_auteur » : tous les abonnements des comptes de
 * l'équipe, sauf ceux de l'auteur (filtre sur l'identifiant du compte, jamais sur le rôle).
 * La clé porte l'équipe : deux équipes ne partagent jamais un envoi.
 * @param {{ teamId: string, authorId: string, month: string, publishedAt: Date, first: boolean }} publication
 * @returns {Promise<string|null>}
 */
export function enqueuePublication(tx, { teamId, authorId, month, publishedAt, first }) {
  return enqueue(
    tx,
    {
      cle: `publication:${teamId}:${month}:${publishedAt.toISOString()}`,
      audience: 'tous_sauf_auteur',
      teamId,
      authorId,
      payload: publicationPayload(month, first),
      expireAt: new Date(publishedAt.getTime() + EVENT_LIFETIME_MS),
    },
    { user: { team_id: teamId }, user_id: { not: authorId } },
  );
}

/**
 * Alertes de conflit aux administrateurs, sous le verrou du mois : une par jour. La clé porte la version
 * publiée : défaire puis refaire le même conflit sur la même version n'alerte pas deux fois.
 * @param {{ teamId: string, participant: { id: string, name: string }, days: string[], version: Date }} conflict
 * @returns {Promise<string[]>} identifiants des envois créés
 */
export async function enqueueConflicts(tx, { teamId, participant, days, version }) {
  const expireAt = new Date(Date.now() + EVENT_LIFETIME_MS);
  const ids = [];
  for (const day of days) {
    const id = await enqueue(
      tx,
      {
        cle: `conflit:${participant.id}:${day}:${version.toISOString()}`,
        audience: 'administrateur',
        teamId,
        payload: conflictPayload(participant, day),
        expireAt,
      },
      { user: { team_id: teamId, role: 'admin' } },
    );
    if (id) ids.push(id);
  }
  return ids;
}

/**
 * Inscrit le rappel dû, s'il y en a un, pour chaque équipe qui ne l'a pas encore. Tous les participants
 * abonnés sont visés, qu'ils aient validé ou non. Idempotent : la clé porte l'équipe et le mois.
 * @param {Date} [now]
 * @returns {Promise<number>} nombre d'envois créés
 */
export async function enqueueDueReminders(now = new Date()) {
  const due = dueReminder(now);
  if (!due) return 0;
  const teams = await prisma.team.findMany({
    where: { notification_jobs: { none: { type: 'rappel', cle: { endsWith: `:${due.month}` } } } },
    select: { id: true },
  });
  let count = 0;
  for (const { id: teamId } of teams) {
    const job = {
      cle: `rappel:${teamId}:${due.month}`,
      audience: 'participants',
      teamId,
      payload: reminderPayload(due.month),
      expireAt: due.expireAt,
    };
    const recipients = { user: { team_id: teamId, role: 'participant' } };
    if (await prisma.$transaction((tx) => enqueue(tx, job, recipients))) count += 1;
  }
  return count;
}
