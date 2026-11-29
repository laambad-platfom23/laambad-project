-- A15 (Phase 2 feedback): "active students" = everyone using the platform right now (learning, the dashboard,
-- a live session or the class chat), not only those with the class chat open. Every signed-in page checks in
-- about once a minute; one row per user.
-- Additive and re-runnable (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS user_presence (
  user_id       uuid        PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  -- the last check-in of an open, visible page
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  -- where: learning | dashboard | live | chat
  place         varchar(24) NULL
);

CREATE INDEX IF NOT EXISTS user_presence_seen_idx ON user_presence (last_seen_at DESC);
