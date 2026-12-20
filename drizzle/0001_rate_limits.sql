CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS rate_limits_window_started_at_idx
  ON rate_limits (window_started_at);
