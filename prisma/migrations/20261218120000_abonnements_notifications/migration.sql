-- Abonnements des navigateurs aux notifications (AD-4) : une ligne par endpoint (clé primaire, donc unique),
-- rattachée à un compte. Créée seulement par une activation explicite ; la suppression d'un compte
-- supprime ses abonnements, celle d'une session n'y touche pas.
CREATE TABLE push_subscriptions (
  endpoint varchar(2048) PRIMARY KEY,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Date de l'activation ; dernier envoi réussi (vide tant qu'aucun envoi n'a réussi).
  created_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz
);
CREATE INDEX push_subscriptions_user_idx ON push_subscriptions(user_id);
