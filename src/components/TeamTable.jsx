/** Vue administrative des membres et de leur déclaration mensuelle : tableau, ou une fiche par personne
    sur téléphone (team.css). Les rôles ARIA gardent le sens du tableau quand display change. */
import { initials } from '../domain/format.js';
/**
 * Tableau de l'équipe pour le mois affiché.
 * @param data réponse de /api/planning (members, declarations, absences)
 * @param onResetPassword reçoit le membre dont l'administrateur veut réinitialiser le mot de passe
 * @param disabled désactive les boutons pendant une action
 */
export default function TeamTable({ data, onResetPassword, disabled }) {
  return (
    <div className="table-scroll">
      <table className="team-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader">Participant</th>
            <th role="columnheader">Déclaration du mois</th>
            <th role="columnheader">Jours indisponibles</th>
            <th role="columnheader">Charge du mois</th>
            <th className="team-access" role="columnheader">
              Accès
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {data.members.map((member) => {
            // Déclaration de ce membre pour le mois (undefined s’il n’a rien envoyé).
            const declaration = data.declarations.find((row) => row.user_id === member.id);
            // Ses jours d'absence, réduits au numéro du jour (ex. 3, 4, 17).
            const days = data.absences
              .filter((row) => row.user_id === member.id)
              .map((row) => Number(row.day.slice(-2)));
            // Ses tâches attribuées dans le mois affiché et cumul horaire.
            const memberTasks = (data.tasks || []).filter((task) => task.participant_id === member.id);
            const totalHours = memberTasks.reduce((sum, t) => {
              const [sh, sm] = t.start.split(':').map(Number);
              const [eh, em] = t.end.split(':').map(Number);
              return sum + (eh * 60 + em - (sh * 60 + sm)) / 60;
            }, 0);
            return (
              <tr key={member.id} role="row">
                <td role="cell">
                  <div className="member">
                    <i className="avatar" aria-hidden="true">
                      {initials(member.name)}
                    </i>
                    <div>
                      <b>{member.name}</b>
                      <small>{member.email}</small>
                    </div>
                  </div>
                </td>
                <td role="cell" data-label="Déclaration du mois">
                  <span className={`badge ${declaration?.confirmed_at ? 'green' : 'amber'}`}>
                    {declaration?.confirmed_at ? 'Validée' : declaration ? 'Brouillon' : 'En attente'}
                  </span>
                </td>
                <td role="cell" data-label="Jours indisponibles">
                  {days.length
                    ? days.join(', ')
                    : declaration?.confirmed_at
                      ? 'Disponible tout le mois'
                      : 'Non confirmé'}
                </td>
                <td role="cell" data-label="Charge du mois">
                  {memberTasks.length ? (
                    <div className="workload-cell">
                      <b>
                        {memberTasks.length} tâche{memberTasks.length > 1 ? 's' : ''}
                      </b>
                      <small>
                        {totalHours} h planifiée{totalHours > 1 ? 's' : ''}
                      </small>
                    </div>
                  ) : (
                    <span className="workload-zero">0 tâche</span>
                  )}
                </td>
                {/* Réinitialisation après confirmation ; rien n'indique qui a un mot de passe provisoire. */}
                <td className="team-access" role="cell">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => onResetPassword(member)}
                    disabled={disabled}
                    aria-label={`Réinitialiser le mot de passe de ${member.name}`}
                  >
                    Réinitialiser le mot de passe
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {/* Équipe vide : invitation à générer un premier code. */}
      {!data.members.length && (
        <div className="empty">
          <h3>Invitez votre premier participant</h3>
          <p>Générez un code d’invitation et transmettez-le avec le lien de la page d’inscription.</p>
        </div>
      )}
    </div>
  );
}
