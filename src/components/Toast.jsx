'use client';
/** Notifications flottantes (toasts) : disparition automatique, sauf une erreur qui propose « Réessayer ». */
import { useEffect, useState } from 'react';

/**
 * Affiche des alertes flottantes discrètes avec barre de progression et fermeture manuelle.
 * @param {{ error?: string, message?: string, warning?: string, onClear?: () => void,
 *   onRetry?: () => void }} props onRetry : relance ce que l'erreur a empêché
 */
export default function Toast({ error, message, warning, onClear, onRetry }) {
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState({ text: '', type: '' });
  // Une erreur que l'on peut réessayer reste jusqu'à sa fermeture : 4,5 s ne suffisent pas pour agir.
  const lasting = Boolean(error && onRetry);

  useEffect(() => {
    const text = error || message || warning;
    const type = error ? 'error' : warning ? 'warning' : message ? 'success' : '';

    if (text) {
      setCurrent({ text, type });
      setVisible(true);
      if (lasting) return;
      const timer = setTimeout(() => {
        setVisible(false);
        onClear?.();
      }, 4500);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
    // Sans onClear, recréée à chaque rendu : un message fermé reviendrait à la moindre actualisation.
  }, [error, message, warning, lasting]);

  if (!visible || !current.text) return null;

  return (
    <aside
      className={`toast-container toast-${current.type}`}
      role={current.type === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <div className="toast-icon">
        {current.type === 'success' && (
          <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
        )}
        {current.type === 'error' && (
          <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
        )}
        {current.type === 'warning' && (
          <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </div>
      <div className="toast-body">
        <p className="toast-text">{current.text}</p>
        {current.type === 'error' && onRetry && (
          <button type="button" className="secondary retry" onClick={onRetry}>
            Réessayer
          </button>
        )}
      </div>
      <button
        type="button"
        className="toast-close"
        onClick={() => {
          setVisible(false);
          onClear?.();
        }}
        aria-label="Fermer la notification"
      >
        ×
      </button>
      {!lasting && <div className="toast-progress" aria-hidden="true" />}
    </aside>
  );
}
