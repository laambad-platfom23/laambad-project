-- A46: WhatsApp on until turned off, Exam Prep units + questions per attempt + landing points, book reading
-- for streaks / leaderboard. Only adds columns / a table (IF NOT EXISTS): safe to run again.
-- Apply BEFORE deploying the A46 code (Prisma reads the new columns). Run with psql -v ON_ERROR_STOP=1.
BEGIN;

-- WhatsApp reminders are ON for everyone with a number until the person turns them off (then: when)
ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_off_at timestamptz;

-- Exam Prep: how many questions one practice draws (empty = all), and the landing page's
-- "What you'll practise" points (one per line)
ALTER TABLE exam_preps ADD COLUMN IF NOT EXISTS questions_per_attempt integer;
ALTER TABLE exam_preps ADD COLUMN IF NOT EXISTS highlights text;

-- an attempt can practise one unit (section) instead of the whole exam
ALTER TABLE exam_prep_attempts ADD COLUMN IF NOT EXISTS section_id uuid;

-- pages read in the book reader per person, book and day (streak + leaderboard points)
CREATE TABLE IF NOT EXISTS book_reading_log (
  user_id  uuid    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id  uuid    NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  day      date    NOT NULL,
  pages    integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book_id, day)
);
CREATE INDEX IF NOT EXISTS book_reading_log_day_idx ON book_reading_log (day);
CREATE INDEX IF NOT EXISTS exam_prep_attempts_submitted_idx ON exam_prep_attempts (submitted_at) WHERE submitted_at IS NOT NULL;

COMMIT;
