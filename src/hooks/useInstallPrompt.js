'use client';
/** Aide à l'installation : invite du navigateur sur Android, étapes sur iPhone, rien une fois installée. */
import { useEffect, useState } from 'react';
import { installPlatform, isInstalled } from '../domain/installation.js';
import {
  dismissedThisVisit,
  getInstallState,
  markHidden,
  rememberDismissed,
  subscribe,
  takePrompt,
} from './installPrompt.js';

/**
 * État de l'encart d'installation de l'espace connecté.
 * mode : 'none' (rien à afficher), 'button' (Android, invite disponible) ou 'iphone' (étapes).
 * window et navigator ne sont lus qu'après le montage : le rendu serveur ne montre rien.
 * L'invite d'Android est captée par le magasin installPrompt.js, démarré dans le layout racine.
 */
export function useInstallPrompt() {
  const [mode, setMode] = useState('none');
  useEffect(() => {
    // Application installée, ou encart masqué pendant cette visite (sessionStorage ou magasin) : rien.
    const { hidden, installed } = getInstallState();
    if (hidden || installed || isInstalled(window) || dismissedThisVisit(window)) return;
    const platform = installPlatform(window.navigator?.userAgent);
    if (platform === 'iphone') {
      setMode('iphone');
      return;
    }
    // Ordinateur et autres : aucun encart.
    if (platform !== 'android') return;
    // Android : le bouton suit l'invite gardée, arrivée avant ou après le montage.
    // Le magasin vide l'invite dès que l'encart est masqué ou l'application installée.
    const update = () => setMode(getInstallState().prompt ? 'button' : 'none');
    update();
    return subscribe(update);
  }, []);
  /** Ouvre l'invite du navigateur ; une invite ne sert qu'une fois, quel que soit le choix. */
  async function install() {
    const event = takePrompt();
    if (!event) return;
    setMode('none');
    try {
      await event.prompt();
    } catch {
      /* Invite refusée par le navigateur : le bouton revient s'il réémet l'événement. */
    }
  }
  /** Masque l'encart pour la visite en cours. */
  function dismiss() {
    setMode('none');
    rememberDismissed(window);
    markHidden();
  }
  return { mode, install, dismiss };
}
