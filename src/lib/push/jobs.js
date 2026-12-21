/**
 * @module lib/push/jobs
 * @description File d'envois des notifications (AD-1, AD-5, AD-8) : rédaction du contenu et inscription
 * d'un envoi avec ses livraisons, dans la transaction de l'appelant. Rien n'est envoyé ici (voir sender.js).
 *
 * - publicationPayload(month, first)  : contenu { type, title, body, url, tag } d'une publication (AD-3, C5).
 * - enqueuePublication(tx, …)         : envoi « publication » et une livraison par abonnement visé.
 *
 * Seule POST /api/publish l'appelle, et seulement si le mois n'était pas publié au début de sa
 * transaction (AD-6, C2).
 */

import { randomUUID } from 'node:crypto';
import { monthLabel } from '@/domain/calendar.js';
import { viewPath } from '@/domain/addresses.js';

/** Échéance d'une notification de publication : 72 h après la publication (relance et TTL s'arrêtent là). */
export const PUBLICATION_LIFETIME_MS = 72 * 60 * 60 * 1000;

/**
 * Contenu d'une notification de publication, rien de plus (C5).
 * @param {string} month - « AAAA-MM »
 * @param {boolean} first - première publication du mois (schedules.first_published_at encore vide)
 */
export function publicationPayload(month, first) {
  const label = monthLabel(month);
  // Élision devant une voyelle : « d’avril », « d’août », « d’octobre » ; « de novembre » sinon.
  const of = /^[aeiouyàâéèêîôû]/i.test(label) ? `d’${label}` : `de ${label}`;
  return {
    type: 'publication',
    title: 'Planning Serein',
    body: first ? `Le planning ${of} est publié` : `Le planning ${of} a été mis à jour`,
    url: viewPath('participant', 'planning', month),
    tag: `publication:${month}`,
  };
}

/**
 * Inscrit l'envoi d'une publication et ses livraisons, dans la transaction de l'appelant (prise sous le
 * verrou du mois). Audience « tous_sauf_auteur » : tous les abonnements des comptes de l'équipe, sauf ceux
 * de l'auteur (filtre sur l'identifiant du compte, jamais sur le rôle). Un abonnement activé plus tard
 * n'a pas de livraison. La clé porte l'équipe : deux équipes ne partagent jamais un envoi.
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ teamId: string, authorId: string, month: string, publishedAt: Date, first: boolean }} publication
 * @returns {Promise<string|null>} identifiant de l'envoi créé, ou null si sa clé existait déjà
 */
export async function enqueuePublication(tx, { teamId, authorId, month, publishedAt, first }) {
  const id = randomUUID();
  const cle = `publication:${teamId}:${month}:${publishedAt.toISOString()}`;
  const expireAt = new Date(publishedAt.getTime() + PUBLICATION_LIFETIME_MS);
  const payload = JSON.stringify(publicationPayload(month, first));
  // INSERT … ON CONFLICT (cle) DO NOTHING : une clé déjà connue ne crée ni envoi ni livraison.
  const created = await tx.$queryRaw`
    INSERT INTO notification_jobs (id, cle, type, audience, team_id, author_id, payload, expire_at)
    VALUES (${id}::uuid, ${cle}, 'publication', 'tous_sauf_auteur', ${teamId}::uuid, ${authorId}::uuid,
            ${payload}::jsonb, ${expireAt.toISOString()}::timestamptz)
    ON CONFLICT (cle) DO NOTHING
    RETURNING id`;
  if (!created.length) return null;

  const subscriptions = await tx.pushSubscription.findMany({
    where: { user: { team_id: teamId }, user_id: { not: authorId } },
    select: { endpoint: true },
  });
  if (subscriptions.length) {
    await tx.notificationDelivery.createMany({
      data: subscriptions.map(({ endpoint }) => ({ id: randomUUID(), job_id: id, endpoint })),
    });
  }
  return id;
}
