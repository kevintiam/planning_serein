/**
 * @module api/auth/login
 * @description POST /api/auth/login — connexion par courriel + mot de passe.
 *
 * 1. Valide le courriel et le mot de passe.
 * 2. Limite les tentatives et compare le mot de passe avec bcrypt (verifyLogin, lib/auth.js) :
 *    10 par courriel et 100 par adresse IP toutes les 15 minutes.
 * 3. Mot de passe provisoire (réinitialisé par l'administrateur) : { passwordChangeRequired: true },
 *    sans session ; le participant le remplace par POST /api/auth/password.
 * 4. Sinon, crée une session et pose le cookie httpOnly, puis fait le ménage des lignes expirées.
 */

export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { createLoginSession, verifyLogin, signedIn } from '@/lib/auth.js';
import { isValidEmail, cleanText } from '@/lib/validation.js';

/**
 * @param {Request} request - corps JSON { email, password }
 * @returns {Promise<NextResponse>} { user } + cookie de session, { passwordChangeRequired: true }, ou { error }.
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const email = cleanText(body?.email).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';

    // Étape 1 : validation
    if (!isValidEmail(email) || !password) {
      return NextResponse.json({ error: 'Courriel ou mot de passe invalide.' }, { status: 400 });
    }

    // Étape 2 : limites de tentatives, puis utilisateur + mot de passe
    const { user, error } = await verifyLogin(request, email, password);
    if (error) return error;

    // Étape 3 : un compte marqué n'a jamais de session tant que le provisoire n'est pas remplacé.
    if (user.must_change_password) {
      return NextResponse.json(
        { passwordChangeRequired: true },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // Étape 4 : session + cookie, sauf si le mot de passe a été réinitialisé pendant la vérification
    const token = await createLoginSession(user);
    if (!token) {
      return NextResponse.json({ error: 'Courriel ou mot de passe incorrect.' }, { status: 401 });
    }
    return signedIn(user, token);
  } catch (error) {
    console.error('Erreur lors de la connexion :', error.code || error.name);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
