/**
 * @module lib/password-reset
 * @description Réinitialisation du mot de passe d'un participant par son administrateur (R6, AD-7).
 *
 * - temporaryPassword()               : mot de passe provisoire aléatoire, lisible et facile à dicter.
 * - resetPassword(admin, participantId) : nouveau hachage, indicateur et fermeture des sessions,
 *                                         dans une seule transaction.
 */

import { randomInt } from 'node:crypto';
import { prisma } from '@/lib/prisma.js';
import { hashPassword } from '@/lib/crypto.js';

/** Sans caractères ambigus (0/O, 1/I/L) : 31 symboles, majuscules et chiffres. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * 16 caractères tirés par un aléa cryptographique (randomInt, sans biais), en 4 groupes de 4
 * séparés par des tirets, par exemple « K7QM-3TXA-PW9C-HN4E » : environ 79 bits d'entropie.
 * Les 19 caractères respectent isValidPassword (12 à 128).
 * @returns {string}
 */
export function temporaryPassword() {
  const groups = Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''),
  );
  return groups.join('-');
}

/**
 * Remplace le mot de passe d'un participant de l'équipe de l'administrateur par un provisoire.
 * Dans la même transaction : nouveau hachage, must_change_password à vrai et suppression de toutes
 * ses sessions (même règle que scripts/reset-password.mjs). Aucune autre donnée ne change.
 * Le provisoire n'est jamais stocké en clair ; une nouvelle réinitialisation invalide le précédent.
 * @param {{ team_id: string }} admin - administrateur vérifié par requireUser
 * @param {string} participantId - UUID déjà validé
 * @returns {Promise<string|null>} le provisoire, ou null si la cible n'est pas un participant de l'équipe
 *   (autre équipe, administrateur, soi-même ou identifiant inconnu : même réponse).
 */
export async function resetPassword(admin, participantId) {
  // Hachage avant la transaction : bcrypt (≈ 0,2 s) ne garde pas de ligne verrouillée.
  const password = temporaryPassword();
  const password_hash = await hashPassword(password);
  const done = await prisma.$transaction(async (tx) => {
    // La portée (équipe, rôle participant) est dans la condition de mise à jour : rien à relire.
    const { count } = await tx.user.updateMany({
      where: { id: participantId, team_id: admin.team_id, role: 'participant' },
      data: { password_hash, must_change_password: true },
    });
    if (!count) return false;
    // Déconnecte tous les appareils du participant.
    await tx.session.deleteMany({ where: { user_id: participantId } });
    return true;
  });
  return done ? password : null;
}
