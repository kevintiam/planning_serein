'use client';
/** Composition des hooks ; la vue reçoit uniquement des données et actions. */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { usePlanning } from './usePlanning.js';
import { useDeclaration } from './useDeclaration.js';
import { usePasswordReset } from './usePasswordReset.js';
import { usePushSubscription } from './usePushSubscription.js';
import { useReturnRefresh } from './useReturnRefresh.js';
import { currentMonth, shiftMonth } from '../domain/calendar.js';
import { viewPath } from '../domain/addresses.js';
/**
 * Assemble tout l'état de l'espace (planning, déclaration, notifications, navigation, fenêtres).
 * Workspace.jsx ne fait qu'afficher ce que ce hook renvoie.
 * @param section section lue dans l'adresse ('planning', 'equipe' ou 'disponibilites')
 * @param month mois « AAAA-MM » lu dans l'adresse
 */
export function useWorkspace(user, section, month) {
  const router = useRouter();
  const planning = usePlanning(month, user);
  const declaration = useDeclaration(user, month, planning.data, planning.reload);
  // Réinitialisation du mot de passe d'un participant (admin, « Mon équipe »), liée à la vue affichée.
  const passwordReset = usePasswordReset(viewPath(user.role, section, month));
  // Notifications de cet appareil : carte de première ouverture et réglage du profil (les deux rôles).
  const notifications = usePushSubscription(user);
  // Date de la fenêtre « Attribuer une tâche » ('' = fenêtre fermée).
  const [taskDay, setTaskDay] = useState('');
  // true = la fenêtre de confirmation du code d'invitation est ouverte.
  const [inviteAsked, setInviteAsked] = useState(false);
  // pending = une nouvelle adresse est demandée au serveur : l'écran affiché est déjà périmé.
  const [pending, startTransition] = useTransition();
  // Demande confirmation avant de perdre des changements non enregistrés.
  const allowLeave = () =>
    !declaration.dirty || window.confirm('Les modifications non enregistrées seront perdues. Continuer ?');
  /**
   * Seule fonction de navigation de l'espace (C16) : garde des changements non enregistrés,
   * puis nouvelle adresse dans l'historique. Ce qui n'est pas précisé (section ou mois) est gardé.
   * Le bouton retour du navigateur, lui, ne demande pas de confirmation (limite acceptée).
   * La transition tient `loading` vrai jusqu'à l'arrivée de la page : contrôles désactivés,
   * donc deux clics rapides ne calculent pas deux fois la même cible depuis l'ancien mois.
   */
  const navigate = (target) => {
    const next = { section, month, ...target };
    // Déjà à cette adresse : ni confirmation ni entrée d'historique en double.
    if (next.section === section && next.month === month) return;
    if (!allowLeave()) return;
    startTransition(() => router.push(viewPath(user.role, next.section, next.month), { scroll: false }));
  };
  // Retour dans l'application : mois relu, sauf pendant une action, une navigation ou une saisie.
  const idle = !(planning.busy || planning.loading || pending || declaration.busy || passwordReset.busy);
  useReturnRefresh(planning.refresh, idle && !declaration.dirty);
  return {
    ...planning,
    // Première erreur à afficher, avec son action « Réessayer » ({} s'il n'y en a pas).
    failure: [planning, declaration, passwordReset, notifications].find((source) => source.error) ?? {},
    // Chargement du mois ou navigation en cours : « Chargement du mois… » et contrôles désactivés.
    loading: planning.loading || pending,
    declaration,
    passwordReset,
    notifications,
    navigate,
    setTab: (value) => navigate({ section: value }),
    taskDay,
    setTaskDay,
    // Mois précédent (-1) ou suivant (+1), même section.
    changeMonth: (amount) => navigate({ month: shiftMonth(month, amount) }),
    // Mois en cours à l'heure d'Ottawa, même section.
    resetToday: () => navigate({ month: currentMonth() }),
    signOut: () => {
      if (allowLeave()) planning.logout();
    },
    /** Le code n'est régénéré qu'après confirmation dans la petite fenêtre. */
    inviteAsked,
    askInvite: () => setInviteAsked(true),
    cancelInvite: () => setInviteAsked(false),
    confirmInvite: async () => {
      await planning.invite();
      setInviteAsked(false);
    },
    // Après la création d'une tâche : recharger le mois et fermer la fenêtre, même si la lecture échoue
    // (la tâche existe : la renvoyer serait refusé).
    taskSaved: async () => {
      await planning.reloadAfterAction();
      setTaskDay('');
    },
  };
}
