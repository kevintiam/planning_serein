'use client';
/** Réinitialisation du mot de passe d'un participant : confirmation, puis provisoire affiché une seule fois. */
import { useEffect, useRef, useState } from 'react';
import ConfirmDialog from './ConfirmDialog.jsx';

/**
 * Mot de passe provisoire, sur le modèle du code d'invitation : copie en un clic et « Fermer ».
 * @param name nom du participant
 * @param password mot de passe provisoire renvoyé par le serveur
 * @param onClose oublie le provisoire
 */
function TemporaryPassword({ name, password, onClose }) {
  const box = useRef(null);
  const field = useRef(null);
  const [copied, setCopied] = useState(false);
  // Nouveau provisoire : la boîte (en haut du contenu) est amenée dans la vue et reçoit le focus,
  // sans toucher au champ pour ne pas ouvrir le clavier du téléphone.
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'center' });
    box.current?.focus({ preventScroll: true });
  }, [password]);

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(password);
      } else {
        field.current?.select();
        document.execCommand('copy');
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* Le champ reste sélectionnable manuellement au focus */
    }
  }

  return (
    <div
      ref={box}
      tabIndex={-1}
      className="invitation password-reset"
      role="region"
      aria-label={`Mot de passe provisoire de ${name}`}
      aria-live="polite"
    >
      <div className="invitation-header">
        <b>Mot de passe provisoire de {name}</b>
        <span className="badge-warning">À copier maintenant</span>
      </div>
      <div className="invitation-input-group">
        <input
          ref={field}
          readOnly
          value={password}
          aria-label="Mot de passe provisoire"
          autoComplete="off"
          spellCheck={false}
          onFocus={(event) => event.target.select()}
        />
        <button
          type="button"
          className={`copy-btn ${copied ? 'copied' : ''}`}
          onClick={handleCopy}
          aria-live="polite"
        >
          {copied ? 'Copié !' : 'Copier'}
        </button>
      </div>
      <div className="password-reset-footer">
        <small>
          Transmettez-le à {name}, qui devra le remplacer à sa prochaine connexion. Il ne sera plus affiché
          après la fermeture de cette boîte ni après un changement de section ou de mois.
        </small>
        <button type="button" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  );
}

/**
 * Affichage de usePasswordReset : confirmation (ConfirmDialog) puis boîte du provisoire.
 * @param reset modèle renvoyé par usePasswordReset (target, shown, busy, confirm, cancel, close)
 */
export default function PasswordResetBox({ reset }) {
  return (
    <>
      {reset.shown && (
        <TemporaryPassword name={reset.shown.name} password={reset.shown.password} onClose={reset.close} />
      )}
      {reset.target && (
        <ConfirmDialog
          title={`Réinitialiser le mot de passe de ${reset.target.name} ?`}
          confirmLabel="Réinitialiser"
          onConfirm={reset.confirm}
          onCancel={reset.cancel}
          busy={reset.busy}
        >
          <p>
            Toutes ses sessions seront fermées. Un mot de passe provisoire vous sera affiché une seule fois ;{' '}
            {reset.target.name} devra le remplacer à sa prochaine connexion.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
