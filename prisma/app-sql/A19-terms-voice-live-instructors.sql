-- A19 (Phase 2 comments + Phase 3 list, 2026-11-30): terms acceptance, voice messages in the class chat,
-- live session attendance / series, instructor applications.
-- Additive and re-runnable (IF NOT EXISTS). Apply BEFORE deploying the code: Prisma selects the new users /
-- course_discussion_messages / live_sessions columns.

-- when the person accepted the Terms and the Privacy policy (sign up, Google sign up)
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz NULL;

-- class chat: a voice message (audio file on our storage) and its length
ALTER TABLE course_discussion_messages ADD COLUMN IF NOT EXISTS audio_url varchar(1024) NULL;
ALTER TABLE course_discussion_messages ADD COLUMN IF NOT EXISTS audio_seconds integer NULL;

-- live sessions: a weekly series, and when the instructor really started / ended it
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS series_id uuid NULL;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS started_at timestamptz NULL;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS ended_at timestamptz NULL;
CREATE INDEX IF NOT EXISTS live_sessions_series_idx ON live_sessions (series_id) WHERE series_id IS NOT NULL;

-- who joined a live session (the "Join" button), first and last time, how many times
CREATE TABLE IF NOT EXISTS live_session_attendance (
  session_id       uuid        NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
  user_id          uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_joined_at  timestamptz NOT NULL DEFAULT now(),
  last_joined_at   timestamptz NOT NULL DEFAULT now(),
  joins            integer     NOT NULL DEFAULT 1,
  PRIMARY KEY (session_id, user_id)
);

-- "Become an instructor": an application an admin approves (the account becomes an instructor) or rejects
CREATE TABLE IF NOT EXISTS instructor_applications (
  id            uuid          PRIMARY KEY,
  user_id       uuid          NULL REFERENCES users(id) ON DELETE SET NULL,
  name          varchar(160)  NOT NULL,
  email         varchar(255)  NOT NULL,
  phone         varchar(40)   NULL,
  expertise     varchar(200)  NOT NULL,
  bio           text          NOT NULL,
  course_idea   text          NULL,
  links         text          NULL,
  status        varchar(16)   NOT NULL DEFAULT 'pending',
  admin_note    text          NULL,
  terms_accepted_at timestamptz NOT NULL DEFAULT now(),
  created_at    timestamptz   NOT NULL DEFAULT now(),
  reviewed_at   timestamptz   NULL,
  reviewed_by   uuid          NULL
);
CREATE INDEX IF NOT EXISTS instructor_applications_status_idx ON instructor_applications (status, created_at DESC);
CREATE INDEX IF NOT EXISTS instructor_applications_email_idx ON instructor_applications (lower(email));
