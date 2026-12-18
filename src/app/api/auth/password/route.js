/**
 * @module api/auth/password
 * @description POST /api/auth/password — remplace le mot de passe provisoire donné par l'administrateur (R7).
 *
 * 1. Valide le courriel, le provisoire et le nouveau mot de passe (12 à 128 caractères, différent du provisoire).
 * 2. Revérifie le provisoire avec les limites de la connexion (mêmes compteurs login:/login-ip:).
 * 3. Refuse un compte sans réinitialisation en attente.
 * 4. Dans une transaction : nouveau hachage, indicateur remis à faux et session créée.
 *    Même cookie et même réponse { user } que POST /api/auth/login.
 */

export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma.js';
import { createSession, verifyLogin, signedIn } from '@/lib/auth.js';
import { hashPassword } from '@/lib/crypto.js';
import { isValidEmail, isValidPassword, cleanText } from '@/lib/validation.js';

/**
 * @param {Request} request - corps JSON { email, password, newPassword } (password = le provisoire)
 * @returns {Promise<NextResponse>} { user } + cookie de session, ou { error }.
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const email = cleanText(body?.email).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';
    const newPassword = body?.newPassword;

    // Étape 1 : validation, sans compter de tentative (la confirmation est vérifiée par le navigateur).
    if (!isValidEmail(email) || !password) {
      return NextResponse.json({ error: 'Courriel ou mot de passe invalide.' }, { status: 400 });
    }
    if (!isValidPassword(newPassword)) {
      return NextResponse.json({ error: 'Utilisez de 12 à 128 caractères.' }, { status: 400 });
    }
    if (newPassword === password) {
      return NextResponse.json(
        { error: 'Choisissez un mot de passe différent du mot de passe provisoire.' },
        { status: 400 },
      );
    }

    // Étape 2 : limites de la connexion, puis le provisoire (401 générique s'il est faux)
    const { user, error } = await verifyLogin(request, email, password);
    if (error) return error;

    // Étape 3 : seulement après une réinitialisation (révélé uniquement à qui connaît le mot de passe)
    if (!user.must_change_password) {
      return NextResponse.json(
        { error: 'Aucun changement de mot de passe n’est demandé pour ce compte.' },
        { status: 400 },
      );
    }

    // Étape 4 : la mise à jour exige encore le hachage vérifié. Si une nouvelle réinitialisation
    // l'a remplacé entre-temps, rien ne change et le provisoire utilisé est refusé.
    const password_hash = await hashPassword(newPassword);
    const token = await prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: user.id, password_hash: user.password_hash, must_change_password: true },
        data: { password_hash, must_change_password: false },
      });
      return count ? createSession(user.id, tx) : null;
    });
    if (!token) {
      return NextResponse.json({ error: 'Courriel ou mot de passe incorrect.' }, { status: 401 });
    }
    return signedIn(user, token);
  } catch (error) {
    console.error('Erreur lors du changement de mot de passe :', error.code || error.name);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
