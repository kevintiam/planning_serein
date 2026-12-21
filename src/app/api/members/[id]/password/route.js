/**
 * @module api/members/[id]/password
 * @description POST /api/members/{id}/password (admin) — réinitialise le mot de passe d'un participant
 * de son équipe (R6). Le mot de passe provisoire n'est renvoyé qu'ici, une seule fois, et jamais
 * stocké en clair ; toutes les sessions du participant sont fermées.
 */

export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth.js';
import { resetPassword } from '@/lib/password-reset.js';
import { isValidUuid } from '@/lib/validation.js';

/**
 * @param {import("next/server").NextRequest} request
 * @param {{ params: Promise<{ id: string }> }} context - identifiant du participant dans l'adresse
 * @returns {Promise<NextResponse>} { password } ou { error }.
 */
export async function POST(request, { params }) {
  try {
    // Étape 1 : administrateur connecté (401 sans session, 403 pour un participant)
    const { user, error } = await requireUser(request, 'admin');
    if (error) return error;

    // Étape 2 : identifiant bien formé
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Identifiant de participant invalide.' }, { status: 400 });
    }

    // Étape 3 : réinitialisation, limitée aux participants de son équipe. Autre équipe,
    // administrateur, soi-même ou identifiant inconnu : même 404, rien ne change.
    const password = await resetPassword(user, id);
    if (!password) {
      return NextResponse.json({ error: 'Participant introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ password }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Erreur lors de la réinitialisation du mot de passe :', error.code || error.name);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
