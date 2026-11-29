-- A17 (feature list 2026-11-29): course contents schedule, study plans, exam-prep book references,
-- and indexes for the streak report and the leaderboard.
-- Additive and re-runnable (IF NOT EXISTS). Apply BEFORE deploying the code: Prisma selects the new
-- sections / quiz_questions columns.

-- Course contents schedule: how many days a learner should spend on a topic (NULL = automatic,
-- about 2 lessons a day).
ALTER TABLE sections ADD COLUMN IF NOT EXISTS schedule_days integer NULL;

-- The day a learner's study plan of a course starts (a row exists only after "Restart my plan";
-- otherwise the plan starts on the enrolment / retake day).
CREATE TABLE IF NOT EXISTS study_plans (
  user_id     uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id   uuid        NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  started_on  date        NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_id)
);

-- Exam prep: a question can point to the page of a book where the answer is explained.
ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS reference_book_id uuid NULL REFERENCES books(id) ON DELETE SET NULL;
ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS reference_page integer NULL;

-- Streak report / leaderboard (period filters)
CREATE INDEX IF NOT EXISTS learning_days_day_idx ON learning_days (day);
CREATE INDEX IF NOT EXISTS lesson_progresses_user_completed_idx ON lesson_progresses (user_id, completed_at) WHERE completed = true AND deleted_at IS NULL;
