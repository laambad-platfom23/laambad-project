-- A83: Mentorship Class Management — a class runs a sequence of EXISTING courses month by month, with a
-- start / end date, staff extensions and manual unlocks, and its own reminders.
-- Only adds columns and new tables (IF NOT EXISTS): no existing row is changed. Safe to run again.
-- Apply BEFORE deploying A83 (Prisma reads these columns). Run with psql -v ON_ERROR_STOP=1.
BEGIN;

-- program length (the "3 of 12 months" bar) and its end date; reminders the class sends (JSON settings)
ALTER TABLE mentorship_programs ADD COLUMN IF NOT EXISTS months    integer;
ALTER TABLE mentorship_programs ADD COLUMN IF NOT EXISTS ends_on   date;
ALTER TABLE mentorship_programs ADD COLUMN IF NOT EXISTS reminders jsonb;

-- staff can give one learner more time (after the class end date); the WhatsApp number was proved with a code;
-- how the learner joined: page (the registration pop-up) | staff (added by the team)
ALTER TABLE mentorship_registrations ADD COLUMN IF NOT EXISTS access_until   date;
ALTER TABLE mentorship_registrations ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
ALTER TABLE mentorship_registrations ADD COLUMN IF NOT EXISTS source         varchar(16);

-- the learning path of a class: existing courses, reused (never copied), in order, each in a month of the program
CREATE TABLE IF NOT EXISTS mentorship_program_courses (
  program_id  uuid NOT NULL REFERENCES mentorship_programs(id) ON DELETE CASCADE,
  course_id   uuid NOT NULL REFERENCES courses(id),
  position    integer NOT NULL DEFAULT 0,
  -- month of the program the course opens in (1 = first month); unlock_on, when set, is the exact date
  month       integer,
  unlock_on   date,
  -- true: part of the class at no extra cost (opens on its date); false: the learner buys it (monthly payment)
  included    boolean NOT NULL DEFAULT false,
  PRIMARY KEY (program_id, course_id)
);
CREATE INDEX IF NOT EXISTS mentorship_program_courses_course ON mentorship_program_courses (course_id);

-- a course opened early / without payment for one learner by the team
CREATE TABLE IF NOT EXISTS mentorship_unlocks (
  registration_id uuid NOT NULL REFERENCES mentorship_registrations(id) ON DELETE CASCADE,
  course_id       uuid NOT NULL REFERENCES courses(id),
  unlocked_by     uuid,
  created_at      timestamptz,
  PRIMARY KEY (registration_id, course_id)
);

-- automated reminders already sent (one per learner, kind and event)
CREATE TABLE IF NOT EXISTS mentorship_reminder_log (
  program_id uuid NOT NULL,
  user_id    uuid NOT NULL,
  kind       varchar(24) NOT NULL,
  ref        varchar(120) NOT NULL,
  sent_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, user_id, kind, ref)
);

COMMIT;
