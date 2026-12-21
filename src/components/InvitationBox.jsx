'use client';
/** Boîte d'invitation avec copie en un clic et confirmation visuelle animée. */
import { useState } from 'react';

/**
 * Présente le code d'invitation avec un bouton de copie interactif.
 * @param {{ invitation: string }} props
 */
export default function InvitationBox({ invitation }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(invitation);
      } else {
        const input = document.getElementById('invitation-input');
        input?.select();
        document.execCommand('copy');
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* Le champ reste sélectionnable manuellement au focus */
    }
  }

  return (
    <div className="invitation" role="region" aria-label="Code d’invitation">
      <div className="invitation-header">
        <b>Code d’invitation de l’équipe</b>
        <span className="badge-warning">À copier maintenant</span>
      </div>
      <div className="invitation-input-group">
        <input
          id="invitation-input"
          readOnly
          value={invitation}
          aria-label="Code d’invitation"
          onFocus={(event) => event.target.select()}
        />
        <button
          type="button"
          className={`copy-btn ${copied ? 'copied' : ''}`}
          onClick={handleCopy}
          aria-live="polite"
        >
          {copied ? (
            <>
              <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Copié !
            </>
          ) : (
            <>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                width="15"
                height="15"
                aria-hidden="true"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copier
            </>
          )}
        </button>
      </div>
      <small>
        Transmettez ce code et l’adresse de la page <code>/inscription</code> aux membres de votre équipe. L’ancien
        code a été remplacé.
      </small>
    </div>
  );
}
