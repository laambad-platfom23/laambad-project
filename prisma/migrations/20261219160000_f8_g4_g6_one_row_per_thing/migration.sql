-- Phase 2, P2-7 (F8) and P2-9 (G4, G5, G6): one row per thing, enforced by the database.
-- Four partial unique indexes; Prisma's schema language has no partial indexes, so they live only here (like
-- book_reviews_one_per_user). Each quiz / certificate / submission index follows the clean-up chosen in
-- Decision 8. The clean-up never deletes a row: certificates and submissions get deleted_at, open attempts are
-- closed as timed out. Rows it touched carry this migration's time in updated_at (and deleted_at / finished_at).
-- The withdrawal index comes first, so duplicate pending withdrawals stop the migration before any clean-up.
-- The test (test/f8-g4-g6-one-row-per-thing.test.ts) runs these statements one by one: keep them plain SQL,
-- each ending with ";" at the end of a line, no functions or DO blocks.

-- F8: one pending instructor withdrawal per user. No automatic clean-up: an admin resolves duplicate pending
-- requests by hand first. While any user has two, this statement fails and the whole migration with it.
CREATE UNIQUE INDEX instructor_withdrawals_one_pending_per_user
    ON public.instructor_withdrawals (user_id)
    WHERE status = 'pending';

-- G4: one open attempt per (user, quiz). Keep the newest open attempt; close the others as timed out, the
-- same way quiz start closes a stale attempt (attempt_timeout, fail, not passed).
UPDATE public.quiz_attempts a
   SET attempt_status = 'attempt_timeout',
       result = 'fail',
       passed = false,
       finished_at = now(),
       updated_at = now()
  FROM (
        SELECT id,
               row_number() OVER (PARTITION BY user_id, quiz_id
                                  ORDER BY started_at DESC, created_at DESC NULLS LAST, id DESC) AS n
          FROM public.quiz_attempts
         WHERE finished_at IS NULL AND deleted_at IS NULL
       ) d
 WHERE a.id = d.id AND d.n > 1;

CREATE UNIQUE INDEX quiz_attempts_one_open_per_user_quiz
    ON public.quiz_attempts (user_id, quiz_id)
    WHERE finished_at IS NULL AND deleted_at IS NULL;

-- G5: one live certificate per (user, course). Keep the oldest (its verification ID may be printed); the
-- others get deleted_at.
UPDATE public.certificates c
   SET deleted_at = now(),
       updated_at = now()
  FROM (
        SELECT id,
               row_number() OVER (PARTITION BY user_id, course_id
                                  ORDER BY issued_at ASC, created_at ASC NULLS LAST, id ASC) AS n
          FROM public.certificates
         WHERE deleted_at IS NULL
       ) d
 WHERE c.id = d.id AND d.n > 1;

CREATE UNIQUE INDEX certificates_one_live_per_user_course
    ON public.certificates (user_id, course_id)
    WHERE deleted_at IS NULL;

-- G6: one live submission per (assignment, student). Keep the graded one (the newest graded, if several),
-- else the newest; the others get deleted_at.
UPDATE public.submissions s
   SET deleted_at = now(),
       updated_at = now()
  FROM (
        SELECT id,
               row_number() OVER (PARTITION BY assignment_id, student_id
                                  ORDER BY (graded_at IS NOT NULL) DESC, graded_at DESC NULLS LAST,
                                           submitted_at DESC, id DESC) AS n
          FROM public.submissions
         WHERE deleted_at IS NULL
       ) d
 WHERE s.id = d.id AND d.n > 1;

CREATE UNIQUE INDEX submissions_one_live_per_assignment_student
    ON public.submissions (assignment_id, student_id)
    WHERE deleted_at IS NULL;
