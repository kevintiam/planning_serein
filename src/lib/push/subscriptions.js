/**
 * @module lib/push/subscriptions
 * @description Abonnements des appareils aux notifications (AD-1, AD-4). Seules les routes API
 * l'appellent ; aucun composant ni hook ne l'importe. Rien n'est envoyé ici.
 *
 * - activateSubscription(user, sub)        : activation explicite (bouton) → crée ou rattache la ligne.
 * - reconcileSubscription(user, endpoint)  : rapprochement à chaque chargement de l'espace, sans création.
 * - removeSubscription(user, endpoint)     : désactivation ou déconnexion de cet appareil, pour ce compte.
 *
 * Les données reçues sont déjà validées par isValidPushSubscription / isValidPushEndpoint.
 */

import { prisma } from '@/lib/prisma.js';

/**
 * Seul chemin qui crée une ligne. Un endpoint déjà connu, même d'un autre compte, est rattaché au compte
 * connecté avec les clés reçues : c'est une nouvelle activation (date remise à maintenant, aucun envoi réussi).
 * Upsert natif PostgreSQL (INSERT … ON CONFLICT) : deux activations simultanées ne se gênent pas.
 * @param {{ id: string }} user - utilisateur vérifié par requireUser
 * @param {{ endpoint: string, keys: { p256dh: string, auth: string } }} subscription
 */
export async function activateSubscription(user, { endpoint, keys }) {
  const data = { p256dh: keys.p256dh, auth: keys.auth, user_id: user.id };
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, ...data },
    update: { ...data, created_at: new Date(), last_success_at: null },
  });
}

/**
 * Rapproche l'abonnement du navigateur du compte connecté (R17) :
 * - ligne d'un autre compte : supprimée (cet appareil ne lui envoie plus rien), activation à proposer ;
 * - ligne du compte connecté : confirmée, rien n'est écrit ;
 * - aucune ligne : rien n'est créé.
 * La suppression est conditionnelle et atomique : une ligne rattachée entre-temps au compte connecté reste.
 * @returns {Promise<{ active: boolean, replaced?: true }>}
 */
export async function reconcileSubscription(user, endpoint) {
  const { count } = await prisma.pushSubscription.deleteMany({
    where: { endpoint, user_id: { not: user.id } },
  });
  if (count) return { active: false, replaced: true };
  const mine = await prisma.pushSubscription.count({ where: { endpoint, user_id: user.id } });
  return { active: mine > 0 };
}

/**
 * Supprime la ligne de cet endpoint pour le compte connecté seulement : la ligne d'un autre compte n'est
 * jamais touchée. Sans ligne correspondante, rien ne change (l'appel peut être rejoué).
 */
export async function removeSubscription(user, endpoint) {
  await prisma.pushSubscription.deleteMany({ where: { endpoint, user_id: user.id } });
}
