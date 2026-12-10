-- Le planning dans Postgres (Neon). Un compte, un document JSON.
--
-- Le planning est déjà un seul objet racine dans le navigateur (items, log,
-- quest, subjects, settings). Le stocker d'un bloc garde les deux côtés
-- identiques : ce que le navigateur écrit est exactement ce que la base garde,
-- sans table à faire évoluer à chaque nouvelle carte du jeu.
--
-- Les rappels restent dans la base D1 du Worker : ils ne concernent pas le
-- planning et n'ont pas besoin d'un compte.

CREATE TABLE IF NOT EXISTS accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- L'adresse telle que saisie, pour l'afficher.
  email text NOT NULL,
  -- L'adresse repliée en minuscules : c'est la clé unique.
  email_key text NOT NULL UNIQUE,
  -- pbkdf2$itérations$sel$empreinte, en base64. Jamais le mot de passe.
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Un jeton par appareil connecté. La base ne garde que son empreinte.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account_id);

-- Le planning d'un compte. `revision` monte à chaque écriture : c'est ce qui
-- permet à un appareil de voir qu'un autre a écrit entre-temps.
CREATE TABLE IF NOT EXISTS planners (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  revision bigint NOT NULL DEFAULT 1,
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
