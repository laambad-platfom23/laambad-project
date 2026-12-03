-- A44: instructor 3-month activity rule, and why / when an account was switched off.
-- Only adds columns (IF NOT EXISTS) and sets the start of the clock once: safe to run again.
-- Apply BEFORE deploying the A44 code (Prisma reads the new columns). Run with psql -v ON_ERROR_STOP=1.
BEGIN;

-- why the account was switched off ("inactive_3_months", "ungraded_assignments", "unanswered_questions",
-- "admin", "deleted") and when; empty while the account is active
ALTER TABLE users ADD COLUMN IF NOT EXISTS deactivated_reason varchar(160);
ALTER TABLE users ADD COLUMN IF NOT EXISTS deactivated_at timestamptz;

-- the instructor rule counts from this moment (not from old WordPress history): set to "now" for today's
-- instructors, and again each time an admin switches an instructor back on (a fresh 3 months)
ALTER TABLE users ADD COLUMN IF NOT EXISTS activity_clock_from timestamptz;
UPDATE users u
   SET activity_clock_from = now()
  FROM roles r
 WHERE r.id = u.role_id AND r.slug = 'instructor' AND u.activity_clock_from IS NULL;

COMMIT;
