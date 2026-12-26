/**
 * @module api/cron/notifications
 * @description Passage périodique des notifications (AD-5), appelé chaque heure par cron-job.org, et le 27 à
 * 9 h (Ottawa) par une tâche cron-job.org dédiée ; vercel.json ajoute un appel de secours le 27 à 14 h UTC.
 *
 * GET /api/cron/notifications — en-tête Authorization: Bearer <CRON_SECRET>
 * - CRON_SECRET non configuré : 503, rien n'est fait ;
 * - secret absent ou faux : 401 (comparaison à temps constant), rien n'est fait ;
 * - sinon : inscrit le rappel mensuel s'il est dû (du 27 à 9 h au 28 à 9 h, Ottawa), relance toutes les livraisons non terminées (jamais tentées comprises), par lots, sans lancer
 *   de lot après 20 s, purge les envois échus depuis plus de 30 jours, et répond
 *   { sent, retried, abandoned, remaining }. Idempotent : deux appels rapprochés ne doublent rien.
 * Aucune réponse n'est mise en cache. src/proxy.js laisse passer GET.
 */

export const runtime = 'nodejs';
// Pas de lot lancé après 20 s, 10 s au plus par envoi : réponse vers 30 s au pire (délai de cron-job.org).
// 60 s (maximum du plan Hobby) laisse finir le dernier lot même si cron-job.org a cessé d'attendre.
export const maxDuration = 60;

import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { deliverPending } from '@/lib/push/sender.js';
import { enqueueDueReminders } from '@/lib/push/jobs.js';

/** Aucun nouveau lot n'est lancé après 20 s. */
const BUDGET_MS = 20_000;

/** Réponse JSON, jamais mise en cache (Cache-Control: no-store), erreurs comprises. */
function reply(body, status = 200) {
  const response = NextResponse.json(body, { status });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

/** Empreinte SHA-256 : deux valeurs de même longueur, comparées à temps constant. */
const digest = (value) => createHash('sha256').update(value, 'utf8').digest();

/** Vrai si l'en-tête vaut exactement « Bearer <secret> ». */
function authorized(header, secret) {
  return timingSafeEqual(digest(header ?? ''), digest(`Bearer ${secret}`));
}

/**
 * @param {import("next/server").NextRequest} request
 * @returns {Promise<NextResponse>} { sent, retried, abandoned, remaining } ou { error }.
 */
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return reply({ error: 'Passage périodique non configuré.' }, 503);
  if (!authorized(request.headers.get('authorization'), secret)) {
    return reply({ error: 'Accès refusé.' }, 401);
  }
  try {
    const deadline = Date.now() + BUDGET_MS;
    // Un rappel impossible à inscrire ne bloque pas les autres envois ; il est signalé ensuite (500) et
    // retenté au passage suivant.
    let failure;
    await enqueueDueReminders().catch((error) => (failure = error));
    const counts = await deliverPending(deadline);
    if (failure) throw failure;
    return reply(counts);
  } catch (error) {
    console.error('Erreur du passage périodique des notifications :', error.code || error.name);
    return reply({ error: 'Erreur serveur' }, 500);
  }
}
