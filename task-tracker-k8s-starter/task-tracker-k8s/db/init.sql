CREATE TABLE IF NOT EXISTS tasks (
  id         SERIAL PRIMARY KEY,
  title      VARCHAR(200) NOT NULL,
  done       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO tasks (title, done) VALUES
  ('Read the Kubernetes theory', TRUE),
  ('Write the manifests', FALSE),
  ('Deploy the app with kubectl apply', FALSE);
