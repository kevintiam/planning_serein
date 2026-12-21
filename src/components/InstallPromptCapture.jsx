'use client';
/** Capte l'invite d'installation d'Android dès le premier chargement du document (ne rend rien). */
import { useEffect } from 'react';
import { startInstallCapture } from '../hooks/installPrompt.js';

/**
 * Monté dans le layout racine, conservé pendant les navigations client (accueil → connexion → espace) :
 * l'invite émise avant l'espace connecté reste disponible pour son bouton « Installer ».
 */
export default function InstallPromptCapture() {
  // window n'est lu qu'après le montage ; la fonction d'arrêt retire les écouteurs.
  useEffect(() => startInstallCapture(window), []);
  return null;
}
