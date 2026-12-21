/**
 * @module api/push/subscription
 * @description Abonnement de cet appareil aux notifications (R10, R11, AD-4), tous rôles :
 * - POST   : activation explicite (bouton) → crée la ligne, ou la rattache au compte connecté ;
 * - DELETE : désactivation ou déconnexion → supprime la ligne de cet endpoint pour ce compte seulement.
 * Aucune réponse n'est mise en cache ; aucun journal ne contient d'endpoint ni de clé.
 */

export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth.js';
import { isValidPushEndpoint, isValidPushSubscription } from '@/lib/validation.js';
import { activateSubscription, removeSubscription } from '@/lib/push/subscriptions.js';

const INVALID = 'Abonnement aux notifications invalide.';

/** Aucune réponse n'est mise en cache (Cache-Control: no-store), erreurs comprises. */
function noStore(response) {
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

/** Réponse JSON, jamais mise en cache. */
const reply = (body, status = 200) => noStore(NextResponse.json(body, { status }));

/**
 * Corps : PushSubscription.toJSON() du navigateur, { endpoint, keys: { p256dh, auth } }.
 * @param {import("next/server").NextRequest} request
 * @returns {Promise<NextResponse>} { active: true } ou { error }.
 */
export async function POST(request) {
  try {
    // Étape 1 : session valide (401 sinon ; le navigateur passe par la reconnexion)
    const { user, error } = await requireUser(request);
    if (error) return noStore(error);

    // Étape 2 : abonnement bien formé, sur un service push connu ; sinon rien n'est écrit
    const subscription = await request.json().catch(() => null);
    if (!isValidPushSubscription(subscription)) return reply({ error: INVALID }, 400);

    // Étape 3 : création, ou rattachement au compte connecté si l'endpoint existe déjà
    await activateSubscription(user, subscription);
    return reply({ active: true });
  } catch (error) {
    console.error('Erreur lors de l’activation des notifications :', error.code || error.name);
    return reply({ error: 'Erreur serveur' }, 500);
  }
}

/**
 * Corps : { endpoint }.
 * @param {import("next/server").NextRequest} request
 * @returns {Promise<NextResponse>} { active: false } ou { error }.
 */
export async function DELETE(request) {
  try {
    const { user, error } = await requireUser(request);
    if (error) return noStore(error);

    const body = await request.json().catch(() => null);
    if (!isValidPushEndpoint(body?.endpoint)) return reply({ error: INVALID }, 400);

    await removeSubscription(user, body.endpoint);
    return reply({ active: false });
  } catch (error) {
    console.error('Erreur lors de la désactivation des notifications :', error.code || error.name);
    return reply({ error: 'Erreur serveur' }, 500);
  }
}
