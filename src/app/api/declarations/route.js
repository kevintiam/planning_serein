/**
 * @module api/declarations
 * @description Un participant enregistre ses jours d'absence du mois.
 *
 * PUT /api/declarations — corps { month, days, confirm }
 * - days    : liste de dates « AAAA-MM-JJ » du mois choisi.
 * - confirm : true valide la déclaration ; false la garde en brouillon.
 *
 * Règles :
 * - un mois terminé (voir oldestOpenMonth) n'est plus modifiable ;
 * - le planning publié reste publié, SAUF si la modification rend incompatible une tâche
 *   déjà attribuée à ce participant (absence ce jour-là ou mois dévalidé). Il repasse
 *   alors en brouillon pour que l'admin corrige (les participants gardent la version publiée) ; les autres changements ne gênent personne.
 * - l'administrateur reçoit une alerte par jour qui devient en conflit avec le planning publié (AD-8) :
 *   inscrite dans la transaction, envoyée juste après la réponse.
 */

export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma.js';
import { requireUser } from '@/lib/auth.js';
import { isValidMonth, isValidDate } from '@/lib/validation.js';
import {
  asDate,
  monthRange,
  markDraft,
  lockMonth,
  oldestOpenMonth,
  participantFacts,
  taskConflict,
  publishedConflictDays,
} from '@/lib/planning.js';
import { enqueueConflicts } from '@/lib/push/jobs.js';
import { sendSoon } from '@/lib/push/sender.js';

/**
 * @param {import("next/server").NextRequest} request
 * @returns {Promise<NextResponse>} { saved: true, conflict } ou { error }.
 *   conflict = true si une tâche du participant est devenue incompatible (mois remis en brouillon).
 */
export async function PUT(request) {
  try {
    // Étape 1 : utilisateur connecté (et rôle exigé)
    const { user, error } = await requireUser(request, 'participant');
    if (error) return error;

    // Étape 2 : validation du corps
    const body = await request.json().catch(() => null);
    const month = body?.month;
    const days = body?.days;
    if (!isValidMonth(month)) {
      return NextResponse.json({ error: 'Mois invalide.' }, { status: 400 });
    }
    // Comparaison de textes « AAAA-MM » : l'ordre alphabétique est aussi l'ordre chronologique.
    if (month < oldestOpenMonth()) {
      return NextResponse.json(
        { error: 'Ce mois est terminé : sa déclaration ne peut plus être modifiée.' },
        { status: 400 },
      );
    }
    if (!Array.isArray(days) || days.length > 31 || !days.every(isValidDate)) {
      return NextResponse.json({ error: 'Dates invalides.' }, { status: 400 });
    }
    if (!days.every((day) => day.startsWith(`${month}-`))) {
      return NextResponse.json(
        { error: 'Toutes les dates doivent appartenir au mois choisi.' },
        { status: 400 },
      );
    }
    if (typeof body.confirm !== 'boolean') {
      return NextResponse.json({ error: 'Le champ confirm est requis.' }, { status: 400 });
    }

    // Étape 3 : remplacement des absences du mois, dans une transaction verrouillée
    const { conflict, jobIds } = await prisma.$transaction(async (tx) => {
      await lockMonth(tx, user.team_id, month);
      // Tâches de CE participant, avec sa déclaration : lues avant et après l'écriture.
      const readTasks = () =>
        tx.task.findMany({
          where: { team_id: user.team_id, participant_id: user.id, day: monthRange(month) },
          include: { participant: participantFacts(month) },
        });
      const schedule = await tx.schedule.findUnique({
        where: { team_id_month: { team_id: user.team_id, month } },
        select: { published_tasks: true, version_published_at: true },
      });
      const known = publishedConflictDays(schedule, await readTasks(), month);

      await tx.absence.deleteMany({ where: { user_id: user.id, day: monthRange(month) } });
      const uniques = [...new Set(days)];
      if (uniques.length) {
        await tx.absence.createMany({
          data: uniques.map((day) => ({ user_id: user.id, team_id: user.team_id, day: asDate(day) })),
        });
      }

      const confirmed_at = body.confirm ? new Date() : null;
      await tx.declaration.upsert({
        where: { user_id_month: { user_id: user.id, month } },
        create: { user_id: user.id, team_id: user.team_id, month, confirmed_at },
        update: { confirmed_at, updated_at: new Date() },
      });

      // Étape 4 : les tâches de CE participant sont-elles encore compatibles ?
      // Relu dans la transaction : on voit les absences et la validation qui viennent d'être écrites.
      // Même définition du conflit que l'écran admin et la publication (taskConflict).
      const tasks = await readTasks();
      const broken = tasks.some((task) => taskConflict(task, month));
      if (!broken) return { conflict: false, jobIds: [] };
      await markDraft(tx, user.team_id, month);

      // Étape 5 : alerte pour les seuls jours devenus en conflit (un conflit déjà connu n'alerte plus).
      const newDays = publishedConflictDays(schedule, tasks, month).filter((day) => !known.includes(day));
      const jobIds = newDays.length
        ? await enqueueConflicts(tx, {
            teamId: user.team_id,
            participant: user,
            days: newDays,
            version: schedule.version_published_at,
          })
        : [];
      return { conflict: true, jobIds };
    });
    if (jobIds.length) sendSoon(jobIds);

    return NextResponse.json({ saved: true, conflict });
  } catch (error) {
    console.error('Erreur lors de la déclaration :', error.code || error.name);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
