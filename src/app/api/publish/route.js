/**
 * @module api/publish
 * @description (admin) Publie le planning du mois : les participants voient alors leurs tâches.
 *
 * POST /api/publish — corps { month }
 * Refusé (409) tant qu'une tâche est en conflit (déclaration dévalidée ou absence ce jour-là).
 *
 * Seul point qui publie (AD-6) : la transaction enregistre la copie des tâches que liront les participants,
 * jusqu'à la publication suivante, même si le mois repasse en brouillon. Si le mois n'était pas publié au début de la transaction, la même
 * transaction inscrit l'envoi « publication » (auteur exclu), puis l'envoi part juste après la réponse.
 * Republier un mois déjà publié répond de même et n'inscrit rien (C2).
 */

export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma.js';
import { requireUser } from '@/lib/auth.js';
import { isValidMonth } from '@/lib/validation.js';
import { monthRange, taskFields, participantFacts, taskConflict, lockMonth } from '@/lib/planning.js';
import { enqueuePublication } from '@/lib/push/jobs.js';
import { sendSoon } from '@/lib/push/sender.js';

/**
 * @param {import("next/server").NextRequest} request
 * @returns {Promise<NextResponse>} { published: true } ou { error }.
 */
export async function POST(request) {
  try {
    // Étape 1 : utilisateur connecté (et rôle exigé)
    const { user, error } = await requireUser(request, 'admin');
    if (error) return error;

    // Étape 2 : mois à publier
    const body = await request.json().catch(() => null);
    const month = body?.month;
    if (!isValidMonth(month)) {
      return NextResponse.json({ error: 'Mois invalide.' }, { status: 400 });
    }

    // Étape 3 : vérification des conflits puis publication, sous verrou
    const outcome = await prisma.$transaction(async (tx) => {
      await lockMonth(tx, user.team_id, month);
      // État du mois au début de la transaction, sous le verrou : déjà publié, ou déjà publié une fois.
      const before = await tx.schedule.findUnique({
        where: { team_id_month: { team_id: user.team_id, month } },
        select: { published_at: true, first_published_at: true },
      });

      const tasks = await tx.task.findMany({
        where: { team_id: user.team_id, day: monthRange(month) },
        include: { participant: participantFacts(month) },
        orderBy: [{ day: 'asc' }, { start_time: 'asc' }],
      });
      if (tasks.some((t) => taskConflict(t, month))) return { published: false };

      const published_at = new Date();
      const published_tasks = tasks.map(taskFields);
      // first_published_at n'est posée qu'une fois : jamais remplacée ni effacée.
      const first = !before?.first_published_at;
      await tx.schedule.upsert({
        where: { team_id_month: { team_id: user.team_id, month } },
        create: {
          team_id: user.team_id,
          month,
          published_at,
          first_published_at: published_at,
          published_tasks,
          version_published_at: published_at,
        },
        update: {
          published_at,
          published_tasks,
          version_published_at: published_at,
          ...(first && { first_published_at: published_at }),
        },
      });
      // Déjà publié au début de la transaction : aucune notification (rejouer la publication n'envoie rien).
      if (before?.published_at) return { published: true, jobId: null };
      const jobId = await enqueuePublication(tx, {
        teamId: user.team_id,
        authorId: user.id,
        month,
        publishedAt: published_at,
        first,
      });
      return { published: true, jobId };
    });

    if (!outcome.published) {
      return NextResponse.json(
        { error: 'Résolvez les conflits et les déclarations en attente avant de publier.' },
        { status: 409 },
      );
    }
    // Transaction validée : l'envoi part juste après la réponse, qui ne change pas.
    if (outcome.jobId) sendSoon([outcome.jobId]);
    return NextResponse.json({ published: true });
  } catch (error) {
    console.error('Erreur lors de la publication :', error.code || error.name);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
