-- A14 (Phase 2 test, batch 6): instructors add books like courses; an admin reviews them before they are
-- published. books.status gains "pending" (waiting for review) and "rejected" (changes requested) — the
-- column is already varchar(16), so only the review note and the submit time are new.
-- Additive and re-runnable (IF NOT EXISTS).

ALTER TABLE books ADD COLUMN IF NOT EXISTS review_note text NULL;

ALTER TABLE books ADD COLUMN IF NOT EXISTS submitted_at timestamptz NULL;

-- "My books" of an instructor
CREATE INDEX IF NOT EXISTS books_created_by_idx ON books (created_by);
