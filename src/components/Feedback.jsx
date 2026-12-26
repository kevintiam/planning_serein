/** Messages réutilisables, annoncés par les lecteurs d'écran. */
/**
 * @param error message d'erreur (role=alert : lu immédiatement par les lecteurs d'écran)
 * @param onRetry affiche « Réessayer » à côté de l'erreur (absent : l'écran a déjà son propre bouton)
 * @param message message de succès (role=status : lu sans interrompre)
 * @param warning avertissement à lire sans bloquer (role=status, couleur ambre)
 */
export default function Feedback({ error, onRetry, message, warning }) {
  return (
    <>
      {error && (
        <div className="notice error" role="alert">
          <span>{error}</span>
          {onRetry && (
            <button type="button" className="secondary retry" onClick={onRetry}>
              Réessayer
            </button>
          )}
        </div>
      )}
      {message && (
        <p className="notice success" role="status">
          {message}
        </p>
      )}
      {warning && (
        <p className="notice amber" role="status">
          {warning}
        </p>
      )}
    </>
  );
}
