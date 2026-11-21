/** Messages réutilisables, annoncés par les lecteurs d'écran. */
/**
 * @param error message d'erreur (role=alert : lu immédiatement par les lecteurs d'écran)
 * @param message message de succès (role=status : lu sans interrompre)
 * @param warning avertissement à lire sans bloquer (role=status, couleur ambre)
 */
export default function Feedback({ error, message, warning }) {
  return (
    <>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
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
