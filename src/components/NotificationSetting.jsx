/**
 * Réglage « Notifications sur cet appareil » (R11) : bloc profil de la barre latérale, ou panneau de compte
 * sur téléphone. Active ou désactive cet appareil seul, ordinateur compris.
 * Affichage seul : l'état et les actions viennent de usePushSubscription.
 * Sans clé de notification (available faux), rien n'apparaît.
 */

// Explication affichée à la place de l'interrupteur : vérification en cours, ou activation impossible ici.
const EXPLANATIONS = {
  checking: 'Vérification…',
  denied: 'Bloquées dans les réglages de votre navigateur',
  install: 'Installez l’application sur votre écran d’accueil pour les recevoir.',
  unsupported: 'Non prises en charge par ce navigateur.',
};

/** @param notifications état et actions des notifications de cet appareil */
export default function NotificationSetting({ notifications }) {
  const { available, status, busy, enable, disable } = notifications;
  if (!available) return null;
  const on = status === 'active';
  return (
    // Conteneur propre (.notification-setting) : la barre latérale et le panneau de compte le stylent
    // sans toucher à leurs autres boutons.
    <div className="notification-setting">
      {status === 'active' || status === 'inactive' ? (
        // Interrupteur : l'état est annoncé par aria-checked ; le texte visible le répète pour les yeux.
        <button
          type="button"
          role="switch"
          aria-checked={on}
          className="notification-switch"
          onClick={on ? disable : enable}
          disabled={busy}
        >
          <span>Notifications sur cet appareil</span>
          <small aria-hidden="true">{busy ? 'Un instant…' : on ? 'Activées' : 'Désactivées'}</small>
          <i aria-hidden="true" />
        </button>
      ) : (
        <p>
          <span>Notifications sur cet appareil</span>
          <small>{EXPLANATIONS[status]}</small>
        </p>
      )}
    </div>
  );
}
