-- A13 (Phase 2 test, batch 5): group discussion — who is in the class right now ("online") and who has
-- seen the messages ("Seen by …", the unread count of each class).
-- One row per class (course) and member: refreshed every time the member's open chat checks for new messages.
-- Additive and re-runnable (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS discussion_presence (
  course_id     uuid        NOT NULL REFERENCES courses(id),
  user_id       uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- the member's chat was open (and visible) at this time
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  -- every message up to this time has been seen by the member
  last_read_at  timestamptz NULL,
  PRIMARY KEY (course_id, user_id)
);

CREATE INDEX IF NOT EXISTS discussion_presence_course_seen_idx ON discussion_presence (course_id, last_seen_at DESC);
