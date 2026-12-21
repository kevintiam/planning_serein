'use client';
/** Encart d'aide à l'installation (affichage seul) : la logique des plateformes vit dans useInstallPrompt. */
import { useState } from 'react';
import { useInstallPrompt } from '../hooks/useInstallPrompt.js';

/**
 * Propose d'installer Planning Serein sur l'écran d'accueil du téléphone.
 * Android : bouton « Installer » ; iPhone : étapes du menu Partager ; sinon, rien.
 */
export default function InstallHelp() {
  const { mode, install, dismiss } = useInstallPrompt();
  // Étapes iPhone dépliées ou repliées.
  const [open, setOpen] = useState(false);
  if (mode === 'none') return null;
  return (
    <section className="install-help" aria-labelledby="install-help-title">
      <button className="close" type="button" onClick={dismiss} aria-label="Masquer l’aide d’installation">
        ×
      </button>
      <p className="eyebrow">INSTALLER L’APPLICATION</p>
      <h2 id="install-help-title">Planning Serein sur votre écran d’accueil</h2>
      <p>Ouvrez votre planning d’un geste, sans chercher le lien.</p>
      {mode === 'button' ? (
        <button type="button" className="primary" onClick={install}>
          Installer
        </button>
      ) : (
        <>
          <button
            type="button"
            className="secondary"
            aria-expanded={open}
            aria-controls="install-help-steps"
            onClick={() => setOpen((value) => !value)}
          >
            Voir comment installer
          </button>
          {/* Toujours présente pour aria-controls ; masquée tant que l'aide est repliée.
              Espaces insécables dans les guillemets : « » ne passent jamais seuls à la ligne. */}
          <ol id="install-help-steps" hidden={!open}>
            <li>
              Touchez le bouton Partager (le carré avec une flèche), au besoin dans le menu «&nbsp;⋯&nbsp;».
            </li>
            <li>Choisissez «&nbsp;Ajouter à l’écran d’accueil&nbsp;».</li>
            <li>
              Laissez «&nbsp;Ouvrir en tant qu’app web&nbsp;» activé, puis touchez «&nbsp;Ajouter&nbsp;».
            </li>
          </ol>
        </>
      )}
    </section>
  );
}
