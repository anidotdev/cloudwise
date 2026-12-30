CREATE TABLE IF NOT EXISTS scenarios (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  input jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
