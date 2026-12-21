/** Carte de première ouverture des notifications (R10), textes par rôle. */
// Titre et explication par rôle, au vouvoiement.
const TEXTS = {
  admin: {
    title: 'Restez au courant sur cet appareil',
    body: 'Recevez sur cet appareil les notifications qui vous concernent, même application fermée.',
  },
  participant: {
    title: 'Ne manquez aucune publication',
    body: 'Recevez une notification sur cet appareil dès que le planning du mois est publié ou mis à jour, même application fermée.',
  },
};

/**
 * Carte de la première ouverture de l'application installée (R10) : explique les notifications, puis
 * « Activer les notifications » ou « Plus tard ». Affichage seul : l'état et les actions viennent de
 * usePushSubscription (offer n'est vrai que dans l'application installée). Un refus ne bloque rien.
 * L'administrateur publie lui-même et n'est pas prévenu de ses publications : son texte n'en promet aucune.
 * @param notifications état et actions des notifications de cet appareil
 * @param admin vrai pour l'administrateur
 */
export default function NotificationOffer({ notifications, admin }) {
  const { offer, busy, enable, dismissOffer } = notifications;
  if (!offer) return null;
  const text = admin ? TEXTS.admin : TEXTS.participant;
  return (
    <section className="notification-offer" aria-labelledby="notification-offer-title">
      <p className="eyebrow">NOTIFICATIONS</p>
      <h2 id="notification-offer-title">{text.title}</h2>
      <p>
        {text.body} Vous pourrez changer d’avis à tout moment avec le réglage «&nbsp;Notifications sur cet
        appareil&nbsp;».
      </p>
      <div className="notification-offer-actions">
        <button type="button" className="primary" onClick={enable} disabled={busy}>
          Activer les notifications
        </button>
        <button type="button" className="secondary" onClick={dismissOffer} disabled={busy}>
          Plus tard
        </button>
      </div>
    </section>
  );
}
