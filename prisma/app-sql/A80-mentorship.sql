-- A80: Mentorship classes — a program page reached only by its link, with a registration pop-up.
-- Each program owns a hidden course (status "private"): live sessions, lessons, quizzes and reports work like
-- any course, but it never shows in the catalog. Registrations are reviewed by an admin (or accepted at once).
-- Only creates new tables (IF NOT EXISTS): safe to run again. Apply BEFORE deploying A80 (Prisma reads them).
-- Run with psql -v ON_ERROR_STOP=1.
BEGIN;

CREATE TABLE IF NOT EXISTS mentorship_programs (
  id            uuid PRIMARY KEY,
  created_at    timestamptz,
  updated_at    timestamptz,
  deleted_at    timestamptz,
  -- the hidden course of the program (live sessions, lessons, reports)
  course_id     uuid NOT NULL UNIQUE REFERENCES courses(id),
  slug          varchar(220) NOT NULL UNIQUE,
  title         varchar(255) NOT NULL,
  tagline       varchar(320),
  description   text,
  -- what the program covers: one point per line
  covers        text,
  duration      varchar(160),
  -- how it is delivered (live classes, assignments, one-to-one …)
  delivery      text,
  schedule      varchar(255),
  starts_on     date,
  seats         integer,
  cover_url     varchar(1024),
  -- "review": an admin accepts each registration; "auto": registering opens the class at once
  approval      varchar(16) NOT NULL DEFAULT 'review',
  is_open       boolean NOT NULL DEFAULT true,
  created_by    uuid
);

CREATE TABLE IF NOT EXISTS mentorship_registrations (
  id            uuid PRIMARY KEY,
  created_at    timestamptz,
  updated_at    timestamptz,
  program_id    uuid NOT NULL REFERENCES mentorship_programs(id),
  user_id       uuid NOT NULL REFERENCES users(id),
  phone         varchar(40),
  motivation    text,
  -- pending | accepted | declined
  status        varchar(16) NOT NULL DEFAULT 'pending',
  reviewed_by   uuid,
  reviewed_at   timestamptz,
  UNIQUE (program_id, user_id)
);
CREATE INDEX IF NOT EXISTS mentorship_registrations_program_status ON mentorship_registrations (program_id, status);

COMMIT;
