'use client';
/** Assemblage des vues. Les appels API restent dans les hooks et src/api. */
import { useState, useMemo } from 'react';
import { useWorkspace } from '../hooks/useWorkspace.js';
import MonthBar from './MonthBar.jsx';
import AvailabilityCalendar from './AvailabilityCalendar.jsx';
import PlanningCalendar from './PlanningCalendar.jsx';
import { dailyAvailability } from '../domain/calendar.js';
import TeamTable from './TeamTable.jsx';
import TaskDialog from './TaskDialog.jsx';
import Sidebar from './Sidebar.jsx';
import BottomBar from './BottomBar.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import InvitationBox from './InvitationBox.jsx';
import PasswordResetBox from './PasswordResetBox.jsx';
import InstallHelp from './InstallHelp.jsx';
import NotificationOffer from './NotificationOffer.jsx';
import Toast from './Toast.jsx';
import ActivityFilter from './ActivityFilter.jsx';
import { generateIcs, downloadIcs } from '../domain/ics.js';
import { programmeGrid, programmeFilename, canExportProgramme } from '../domain/programme.js';
import { tablePdf, downloadPdf } from '../domain/pdf.js';
import { TAB_LABELS, sidebarTabs, navItems } from '../domain/navigation.js';

/**
 * Espace connecté (admin ou participant) : barre latérale (barre du bas sur téléphone), en-tête,
 * indicateurs, calendrier ou tableau selon la section, et fenêtres (tâche, code d'invitation, compte).
 * @param user utilisateur fourni par la page serveur (vérifié côté serveur)
 * @param section section lue dans l'adresse par la page serveur
 * @param month mois « AAAA-MM » lu dans l'adresse par la page serveur
 */
export default function Workspace({ user, section, month }) {
  const model = useWorkspace(user, section, month);
  const { data, busy, loading, passwordReset } = model;
  const admin = user.role === 'admin';
  const [activityFilter, setActivityFilter] = useState('');
  const [exportedMsg, setExportedMsg] = useState('');

  // Téléchargement du fichier iCal (.ics) pour synchroniser les tâches avec son agenda.
  const handleExportIcs = () => {
    if (!data?.tasks?.length) return;
    const content = generateIcs(data.tasks, user.team_name, month);
    downloadIcs(`planning-${month}.ics`, content);
    setExportedMsg('Planning exporté au format iCalendar (.ics).');
  };

  // Programme du mois en PDF d'une page, au format du document « Programme-COM » (administrateur).
  const handleExportPdf = () => {
    const grid = programmeGrid({ tasks: data.tasks, members: data.members, month, teamName: user.team_name });
    downloadPdf(programmeFilename(month), tablePdf(grid));
    setExportedMsg('Programme exporté en PDF.');
  };

  // Décompte des activités dans les tâches du mois affiché.
  const activityCounts = useMemo(() => {
    if (!data?.tasks?.length) return [];
    const map = new Map();
    for (const t of data.tasks) {
      map.set(t.title, (map.get(t.title) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [data?.tasks]);

  // Tâches filtrées selon le filtre actif.
  const displayedTasks = useMemo(() => {
    if (!data?.tasks) return [];
    if (!activityFilter) return data.tasks;
    return data.tasks.filter((t) => t.title === activityFilter);
  }, [data?.tasks, activityFilter]);
  // Mêmes conditions que les flèches de mois : pas de navigation pendant une action ou un chargement.
  const navDisabled = busy || model.declaration.busy || loading;
  // true si au moins une tâche est en conflit (la publication est alors bloquée).
  const conflicts = data?.tasks.some((task) => task.conflict);
  // Nombre de personnes disponibles par jour, affiché dans chaque case (admin seulement).
  const availability =
    admin && data ? dailyAvailability(month, data.members, data.declarations, data.absences) : {};

  return (
    <div className="workspace">
      <Sidebar
        user={user}
        admin={admin}
        tabs={sidebarTabs(user.role)}
        section={section}
        onTab={model.setTab}
        tabsDisabled={navDisabled}
        onSignOut={model.signOut}
        signOutDisabled={busy || model.declaration.busy}
        notifications={model.notifications}
      />
      <main className="main-area">
        {/* Fil d'Ariane : équipe / onglet actif, et badge du rôle. */}
        <header>
          <span>
            {user.team_name} / {TAB_LABELS[user.role][section]}
          </span>
          <span className="badge green">{admin ? 'Administrateur' : 'Participant'}</span>
        </header>
        <div className="content">
          {/* Titre de la page, adapté à l’onglet. */}
          <div className="page-heading">
            <div>
              <p className="eyebrow">L’ÉQUIPE, EN HARMONIE</p>
              <h1>
                {section === 'disponibilites'
                  ? 'À chacun ses disponibilités.'
                  : section === 'equipe'
                    ? 'Votre équipe, réunie.'
                    : 'Un mois bien organisé.'}
              </h1>
              <p>
                {admin
                  ? 'Construisez le planning à partir des disponibilités validées.'
                  : 'Un espace personnel, simple et utile.'}
              </p>
            </div>
            {admin && section === 'equipe' && (
              <button className="primary" onClick={model.askInvite} disabled={busy}>
                Générer un code d’invitation
              </button>
            )}
          </div>
          {/* Notifications flottantes discrètes pour un retour d'action sans saut de page. */}
          <Toast
            error={model.error || model.declaration.error || passwordReset.error || model.notifications.error}
            message={exportedMsg || model.message || model.declaration.message}
            warning={model.declaration.warning}
            onClear={() => setExportedMsg('')}
          />
          {/* Aide à l’installation : téléphone seulement, jamais dans l’application installée. */}
          <InstallHelp />
          {/* Notifications : carte de la première ouverture, dans l’application installée seulement. */}
          <NotificationOffer notifications={model.notifications} admin={admin} />
          {/* Nouveau code : affiché une seule fois avec copie en un clic. */}
          {model.invitation && <InvitationBox invitation={model.invitation} />}
          {/* Réinitialisation d'un mot de passe : confirmation, puis provisoire affiché une seule fois. */}
          <PasswordResetBox reset={passwordReset} />
          {/* Trois indicateurs du mois, différents pour l’admin et le participant. */}
          {data && (
            <div className="stats">
              <article>
                <span>{admin ? 'Participants' : 'Mes indisponibilités'}</span>
                <strong>{admin ? data.members.length : data.absences.length}</strong>
              </article>
              <article>
                <span>{admin ? 'Déclarations validées' : 'Mes tâches publiées'}</span>
                <strong>
                  {admin ? data.declarations.filter((row) => row.confirmed_at).length : data.tasks.length}
                </strong>
              </article>
              <article>
                <span>Planning du mois</span>
                <strong className="status-text">{data.published ? 'Publié' : 'Brouillon'}</strong>
              </article>
            </div>
          )}
          {/* Panneau principal : navigation entre les mois, puis contenu de l’onglet. */}
          <section className="panel">
            {/* En-tête visible uniquement lors de l'impression papier ou PDF */}
            <div className="print-header" aria-hidden="true">
              <div>
                <h1>Planning mensuel — {user.team_name}</h1>
                <small>Document officiel généré le {new Date().toLocaleDateString('fr-CA')}</small>
              </div>
              <b>{month}</b>
            </div>
            <MonthBar
              month={month}
              onMove={model.changeMonth}
              onToday={model.resetToday}
              disabled={navDisabled}
            >
              {section === 'planning' && Boolean(data?.tasks?.length) && (
                <>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => window.print()}
                    aria-label="Imprimer le planning du mois"
                    title="Imprimer ou enregistrer en PDF (A4 paysage)"
                  >
                    Imprimer
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={handleExportIcs}
                    aria-label="Exporter vers votre agenda"
                    title="Télécharger le fichier .ics pour Google Calendar, Outlook, Apple Calendar"
                  >
                    Exporter (.ics)
                  </button>
                  {canExportProgramme({ admin, section, tasks: data?.tasks }) && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={handleExportPdf}
                      title="Programme du mois sur une page, au format Programme-COM"
                    >
                      Exporter (PDF)
                    </button>
                  )}
                </>
              )}
              {/* Publication impossible sans tâche, déjà publiée, ou avec des conflits. */}
              {admin && section === 'planning' && (
                <button
                  className="primary"
                  onClick={model.publish}
                  disabled={busy || loading || !data?.tasks.length || data?.published || conflicts}
                >
                  Publier le planning du mois
                </button>
              )}
            </MonthBar>
            {loading ? (
              <p className="empty" role="status">
                Chargement du mois…
              </p>
            ) : !data ? (
              <p className="empty">Impossible de charger le planning. Réessayez en rechargeant la page.</p>
            ) : section === 'disponibilites' ? (
              <AvailabilityCalendar month={month} declaration={model.declaration} />
            ) : section === 'equipe' ? (
              <TeamTable
                data={data}
                onResetPassword={passwordReset.ask}
                disabled={busy || passwordReset.busy}
              />
            ) : (
              <>
                {conflicts && (
                  <p className="notice error">
                    Certaines disponibilités ont changé. Retirez les tâches en conflit puis réattribuez-les.
                  </p>
                )}
                {!admin && !data.published && (
                  <p className="explanation">
                    Le planning est en préparation. Vos tâches apparaîtront après publication.
                  </p>
                )}
                {admin && (
                  <p className="explanation">
                    Cliquez sur une date pour choisir un participant disponible et lui attribuer une tâche.
                  </p>
                )}
                <ActivityFilter
                  activities={activityCounts}
                  total={data.tasks.length}
                  selected={activityFilter}
                  onSelect={setActivityFilter}
                />
                <PlanningCalendar
                  month={month}
                  tasks={displayedTasks}
                  admin={admin}
                  availability={availability}
                  onDay={model.setTaskDay}
                  onRemove={model.removeTask}
                  busy={busy}
                />
              </>
            )}
          </section>
          <p className="footer-note">Un planning simple, pour avancer ensemble.</p>
        </div>
      </main>
      {/* Téléphone (760 px ou moins) : sections et « Profil » dans une barre fixée en bas. */}
      <BottomBar
        items={navItems(user.role, section, navDisabled)}
        onTab={model.setTab}
        user={user}
        notifications={model.notifications}
        onSignOut={model.signOut}
        signOutDisabled={busy || model.declaration.busy}
      />
      {/* Fenêtre de confirmation avant de remplacer le code d'invitation. */}
      {model.inviteAsked && (
        <ConfirmDialog
          title="Générer un nouveau code ?"
          confirmLabel="Générer le code"
          onConfirm={model.confirmInvite}
          onCancel={model.cancelInvite}
          busy={busy}
        >
          <p>Un nouveau code sera créé pour votre équipe.</p>
          <p>
            <b>L’ancien code ne fonctionnera plus</b> pour les nouvelles inscriptions. Les membres déjà
            inscrits gardent leur compte.
          </p>
        </ConfirmDialog>
      )}
      {/* Fenêtre « Attribuer une tâche », ouverte en cliquant sur une case du calendrier. */}
      {model.taskDay && (
        <TaskDialog day={model.taskDay} onClose={() => model.setTaskDay('')} onSaved={model.taskSaved} />
      )}
    </div>
  );
}
