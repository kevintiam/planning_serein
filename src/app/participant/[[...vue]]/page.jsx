/**
 * Espace participant : /participant/<disponibilites|planning>/<AAAA-MM>.
 * La session et le rôle sont vérifiés côté serveur avant toute lecture de l'adresse (C4).
 */
import { redirect } from 'next/navigation';
import { pageUser } from '@/lib/auth.js';
import { resolveView } from '@/domain/addresses.js';
import Workspace from '@/components/Workspace.jsx';
// Toujours rendue à la demande : la page dépend du cookie de session.
export const dynamic = 'force-dynamic';
export default async function Page({ params }) {
  const user = await pageUser('participant');
  const view = resolveView('participant', (await params).vue);
  // Adresse incomplète ou invalide : redirection vers sa forme complète (bouton retour et liens stables).
  if (view.redirect) redirect(view.path);
  return <Workspace user={user} section={view.section} month={view.month} />;
}
