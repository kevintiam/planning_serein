/**
 * @module api/push/subscription/check
 * @description POST /api/push/subscription/check (tous rôles) — rapprochement de l'abonnement du navigateur
 * avec le compte connecté, à chaque chargement de l'espace (R17, AD-4). Confirme la ligne du compte,
 * supprime celle d'un autre compte, et ne crée jamais de ligne.
 */

export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth.js';
import { isValidPushEndpoint } from '@/lib/validation.js';
import { reconcileSubscription } from '@/lib/push/subscriptions.js';

/** Aucune réponse n'est mise en cache (Cache-Control: no-store), erreurs comprises. */
function noStore(response) {
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

/** Réponse JSON, jamais mise en cache. */
const reply = (body, status = 200) => noStore(NextResponse.json(body, { status }));

/**
 * Corps : { endpoint } de l'abonnement courant du navigateur.
 * @param {import("next/server").NextRequest} request
 * @returns {Promise<NextResponse>} { active } avec replaced: true si la ligne d'un autre compte a été
 *   supprimée, ou { error }.
 */
export async function POST(request) {
  try {
    const { user, error } = await requireUser(request);
    if (error) return noStore(error);

    const body = await request.json().catch(() => null);
    if (!isValidPushEndpoint(body?.endpoint)) {
      return reply({ error: 'Abonnement aux notifications invalide.' }, 400);
    }

    return reply(await reconcileSubscription(user, body.endpoint));
  } catch (error) {
    console.error('Erreur lors du rapprochement des notifications :', error.code || error.name);
    return reply({ error: 'Erreur serveur' }, 500);
  }
}
