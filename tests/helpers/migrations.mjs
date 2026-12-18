/** Applique à une base PGlite jetable toutes les migrations Prisma du dépôt, dans l'ordre. */
import { readdir, readFile } from 'node:fs/promises';

const DIRECTORY = 'prisma/migrations';

/**
 * Même ordre que Prisma Migrate : nom du dossier, qui commence par son horodatage.
 * @param pg base PGlite vide
 * @returns {Promise<string[]>} noms des migrations appliquées
 */
export async function applyMigrations(pg) {
  const entries = await readdir(DIRECTORY, { withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const name of names) await pg.exec(await readFile(`${DIRECTORY}/${name}/migration.sql`, 'utf8'));
  return names;
}
