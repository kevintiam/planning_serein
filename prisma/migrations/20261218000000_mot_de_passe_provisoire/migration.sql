-- Mot de passe provisoire donné par l'administrateur : le participant doit le remplacer
-- avant toute session. Les comptes existants ne sont pas concernés (false).
ALTER TABLE users ADD COLUMN must_change_password boolean NOT NULL DEFAULT false;
