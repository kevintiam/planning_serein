/** Trois indicateurs du mois affiché, différents pour l’admin et le participant. */
export default function MonthStats({ data, admin }) {
  return (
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
  );
}
