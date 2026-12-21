-- Notification de chaque publication (AD-5, AD-6, AD-8) : date de première publication, file d'envois
-- et livraisons. À appliquer avant de déployer le code qui publie (sinon la publication répond 500).

-- Première publication : posée une seule fois, jamais effacée (ni par une remise en brouillon).
-- Seule source du libellé « publié » ou « mis à jour ». Les mois déjà publiés reprennent leur date.
ALTER TABLE schedules ADD COLUMN first_published_at timestamptz;
UPDATE schedules SET first_published_at = published_at WHERE published_at IS NOT NULL;

-- Un envoi : clé unique (création par INSERT … ON CONFLICT (cle) DO NOTHING), contenu déjà rédigé
-- { type, title, body, url, tag } et échéance (au-delà, plus de relance ; c'est aussi la fin du TTL).
CREATE TABLE notification_jobs (
  id uuid PRIMARY KEY,
  cle text NOT NULL UNIQUE,
  type varchar(20) NOT NULL CHECK (type IN ('publication', 'rappel', 'conflit')),
  audience varchar(20) NOT NULL CHECK (audience IN ('tous_sauf_auteur', 'participants', 'administrateur')),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  -- Auteur exclu de l'audience ; vide si son compte a été supprimé depuis.
  author_id uuid REFERENCES users(id) ON DELETE SET NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expire_at timestamptz NOT NULL
);
CREATE INDEX notification_jobs_team_idx ON notification_jobs(team_id);
CREATE INDEX notification_jobs_expiry_idx ON notification_jobs(expire_at);

-- Une livraison par abonnement visé, créée dans la même transaction que l'envoi. L'abonnement supprimé
-- (déconnexion, 404/410) laisse la livraison, endpoint vide, avec son statut et ses compteurs.
CREATE TABLE notification_deliveries (
  id uuid PRIMARY KEY,
  job_id uuid NOT NULL REFERENCES notification_jobs(id) ON DELETE CASCADE,
  endpoint varchar(2048) REFERENCES push_subscriptions(endpoint) ON DELETE SET NULL,
  statut varchar(20) NOT NULL DEFAULT 'en_attente'
    CHECK (statut IN ('en_attente', 'envoyee', 'echec_temporaire', 'abandonnee')),
  attempts integer NOT NULL DEFAULT 0,
  last_status_code integer,
  -- Bail de la tentative en cours : une autre tentative attend qu'il soit passé.
  reserved_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  abandoned_at timestamptz
);
CREATE UNIQUE INDEX notification_deliveries_job_endpoint_key ON notification_deliveries(job_id, endpoint);
CREATE INDEX notification_deliveries_endpoint_idx ON notification_deliveries(endpoint);
CREATE INDEX notification_deliveries_statut_idx ON notification_deliveries(statut);
