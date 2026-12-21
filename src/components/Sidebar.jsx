/** Barre latérale : marque, équipe, navigation par onglets et profil. Aucune logique métier. */
import { initials } from '../domain/format.js';
import NotificationSetting from './NotificationSetting.jsx';
import NavIcon from './NavIcon.jsx';
/**
 * @param tabs liste [identifiant, libellé] des onglets
 * @param section section affichée (lue dans l'adresse) : son onglet est actif
 * @param onTab appelé avec l'identifiant de l'onglet cliqué
 * @param tabsDisabled désactive les onglets pendant une action, un enregistrement ou un chargement
 * @param onSignOut déconnexion
 * @param signOutDisabled désactive le bouton pendant une action en cours
 * @param notifications réglage des notifications de cet appareil (usePushSubscription)
 */
export default function Sidebar({
  user,
  admin,
  tabs,
  section,
  onTab,
  tabsDisabled,
  onSignOut,
  signOutDisabled,
  notifications,
}) {
  return (
    <aside className="sidebar">
      <a href="/espace" className="brand">
        <i className="brand-mark" aria-hidden="true" />
        planning<span>serein</span>
      </a>
      <div className="team-title">
        {user.team_name}
        <small>{admin ? 'Espace administrateur' : 'Espace participant'}</small>
      </div>
      <p className="nav-label">ORGANISATION</p>
      <nav>
        {tabs.map(([value, label]) => (
          <button
            key={value}
            className={section === value ? 'active' : ''}
            /* Indique l'onglet actif aux lecteurs d'écran. */
            aria-current={section === value ? 'page' : undefined}
            disabled={tabsDisabled}
            onClick={() => onTab(value)}
          >
            <NavIcon name={value} />
            {label}
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        <b>
          Moins d’organisation.
          <br />
          Plus de sérénité.
        </b>
        <p>Les disponibilités de chacun, un planning pour tous.</p>
      </div>
      <div className="profile">
        <i className="avatar" aria-hidden="true">
          {initials(user.name)}
        </i>
        <b>{user.name}</b>
        <small>{user.email}</small>
        {/* Cet appareil seulement ; rien sans clé de notification. */}
        <NotificationSetting notifications={notifications} />
        <button onClick={onSignOut} disabled={signOutDisabled}>
          Se déconnecter
        </button>
      </div>
    </aside>
  );
}
