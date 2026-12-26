'use client';
/** Panneau de compte de la barre du bas : identité, notifications de cet appareil et déconnexion. */
import { useEffect, useRef } from 'react';
import { initials } from '../domain/format.js';
import NotificationSetting from './NotificationSetting.jsx';
import Feedback from './Feedback.jsx';

/**
 * <dialog> natif ouvert en modal, comme ConfirmDialog : couche supérieure (au-dessus de la barre du bas),
 * focus gardé dedans et touche Échap. Aucune adresse propre (AD-2) : son ouverture vit dans BottomBar.
 * @param user compte connecté (nom, courriel)
 * @param notifications réglage des notifications de cet appareil (usePushSubscription)
 * @param onSignOut déconnexion (model.signOut : garde des changements non enregistrés, oubli de l'appareil).
 *   Le panneau se ferme d'abord : un échec s'affiche alors dans le message (Toast), que la page inerte
 *   et la feuille du panneau cacheraient.
 * @param signOutDisabled désactive « Se déconnecter » pendant une action en cours
 * @param onClose ferme le panneau : bouton « Fermer », Échap ou toucher hors du panneau
 * @param returnFocus référence de l'entrée « Profil », qui reprend le focus une fois le panneau retiré
 */
export default function AccountPanel({
  user,
  notifications,
  onSignOut,
  signOutDisabled,
  onClose,
  returnFocus,
}) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
    // Après le retrait du panneau, la page n'est plus inerte : l'entrée « Profil » peut reprendre le focus.
    return () => returnFocus.current?.focus();
  }, [returnFocus]);
  return (
    <dialog
      ref={dialog}
      className="account-panel"
      aria-labelledby="account-title"
      /* Touche Échap : on ferme nous-mêmes pour garder React synchronisé (comme TaskDialog). */
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      /* Le contenu couvre tout le <dialog> : un clic qui le vise lui-même vient du fond, hors du panneau. */
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="account-panel-body">
        <button className="close" type="button" onClick={onClose} aria-label="Fermer">
          ×
        </button>
        <p className="eyebrow" id="account-title">
          Profil
        </p>
        <div className="account-identity">
          <i className="avatar" aria-hidden="true">
            {initials(user.name)}
          </i>
          <b>{user.name}</b>
          <small>{user.email}</small>
        </div>
        {/* Cet appareil seulement ; rien sans clé de notification. */}
        <NotificationSetting notifications={notifications} />
        {/* Échec de l'interrupteur, affiché ici : le message (Toast) passerait sous le panneau. */}
        <Feedback error={notifications.error} onRetry={notifications.retry} />
        <button
          type="button"
          className="account-signout"
          onClick={() => {
            onClose();
            onSignOut();
          }}
          disabled={signOutDisabled}
        >
          Se déconnecter
        </button>
      </div>
    </dialog>
  );
}
