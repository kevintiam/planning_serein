'use client';
/**
 * Barre d'icônes fixée en bas, sur téléphone seulement (760 px ou moins, bottom-bar.css) : sections du rôle,
 * puis « Profil » qui ouvre le panneau de compte. Aucune logique métier.
 */
import { useRef, useState } from 'react';
import NavIcon from './NavIcon.jsx';
import AccountPanel from './AccountPanel.jsx';

/**
 * Le panneau est rendu à côté de la barre, pas dedans : masquée au-dessus de 760 px (téléphone tourné),
 * elle ne doit pas emporter un panneau modal ouvert, qui laisserait la page inerte. Son ouverture n'a pas
 * d'adresse (AD-2) : elle vit ici.
 * @param items entrées de section { section, label, current, disabled } (navItems), dans l'ordre de SECTIONS
 * @param onTab appelé avec la section touchée (model.setTab, donc navigate et sa garde)
 * @param user compte connecté, montré dans le panneau
 * @param notifications réglage des notifications de cet appareil (usePushSubscription)
 * @param onSignOut déconnexion (model.signOut, avec sa garde et l'oubli de l'appareil)
 * @param signOutDisabled désactive « Se déconnecter » pendant une action en cours
 */
export default function BottomBar({ items, onTab, user, notifications, onSignOut, signOutDisabled }) {
  const [accountOpen, setAccountOpen] = useState(false);
  // Entrée « Profil » : le focus y revient à la fermeture du panneau.
  const profileEntry = useRef(null);
  return (
    <>
      <nav className="bottom-bar" aria-label="Navigation de l’espace">
        {items.map(({ section, label, current, disabled }) => (
          <button
            key={section}
            type="button"
            className={current ? 'active' : ''}
            /* Indique l'entrée active aux lecteurs d'écran, comme dans la barre latérale. */
            aria-current={current ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onTab(section)}
          >
            <NavIcon name={section} />
            <span>{label}</span>
          </button>
        ))}
        <button type="button" ref={profileEntry} aria-haspopup="dialog" onClick={() => setAccountOpen(true)}>
          <NavIcon name="compte" />
          <span>Profil</span>
        </button>
      </nav>
      {accountOpen && (
        <AccountPanel
          user={user}
          notifications={notifications}
          onSignOut={onSignOut}
          signOutDisabled={signOutDisabled}
          onClose={() => setAccountOpen(false)}
          returnFocus={profileEntry}
        />
      )}
    </>
  );
}
