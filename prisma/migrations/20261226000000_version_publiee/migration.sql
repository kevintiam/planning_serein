-- Version publiée conservée pendant les retouches (AD-6) : copie des tâches, écrite à chaque publication et
-- gardée par une remise en brouillon. C'est tout ce que lit un participant. Vide = jamais publié depuis.
-- Forme : [{ id, participant_id, day « AAAA-MM-JJ », start « HH:MM », end « HH:MM », title }].
-- À appliquer avant de déployer le code qui lit cette colonne (sinon la lecture du planning répond 500).
ALTER TABLE schedules ADD COLUMN published_tasks jsonb;
-- Date de cette copie, gardée elle aussi par un brouillon (published_at, lui, est vidé) : elle identifie la
-- version vue par les participants dans la clé d'une alerte de conflit (AD-8).
ALTER TABLE schedules ADD COLUMN version_published_at timestamptz;

-- Les mois déjà publiés restent visibles sans manipulation (C12). Un mois en brouillon n'a plus sa version
-- publiée en base : il reste en préparation jusqu'à sa prochaine publication.
UPDATE schedules s
SET version_published_at = s.published_at, published_tasks = COALESCE(
  (
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'participant_id', t.participant_id,
        'day', to_char(t.day, 'YYYY-MM-DD'),
        'start', to_char(t.start_time, 'HH24:MI'),
        'end', to_char(t.end_time, 'HH24:MI'),
        'title', t.title
      )
      ORDER BY t.day, t.start_time, t.id
    )
    FROM tasks t
    WHERE t.team_id = s.team_id AND to_char(t.day, 'YYYY-MM') = s.month
  ),
  '[]'::jsonb
)
WHERE s.published_at IS NOT NULL;
