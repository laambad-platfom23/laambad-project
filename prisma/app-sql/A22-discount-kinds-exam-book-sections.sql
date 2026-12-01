-- A22 (review comments, 2026-12-01): campaign discount kinds, Exam Prep reference book + sections + page references.
-- Additive and re-runnable (IF NOT EXISTS). Apply BEFORE deploying the code: Prisma selects the new columns.

-- a campaign can take % off (as before), $ off, or set a fixed price (e.g. every course $10)
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS discount_type varchar(16) NOT NULL DEFAULT 'percent';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS discount_amount numeric(16,2) NULL;

-- the book an exam prep is built on (students of the exam may read it)
ALTER TABLE exam_preps ADD COLUMN IF NOT EXISTS book_id uuid NULL REFERENCES books(id) ON DELETE SET NULL;

-- parts of the exam: a range of pages of the book and how many questions it gets
CREATE TABLE IF NOT EXISTS exam_prep_sections (
  id              uuid         PRIMARY KEY,
  exam_id         uuid         NOT NULL REFERENCES exam_preps(id) ON DELETE CASCADE,
  title           varchar(200) NOT NULL,
  page_from       integer      NULL,
  page_to         integer      NULL,
  question_count  integer      NOT NULL DEFAULT 10,
  question_types  varchar(16)[] NOT NULL DEFAULT '{mcq,true_false}',
  sort_order      integer      NOT NULL DEFAULT 0,
  generated_at    timestamptz  NULL,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  deleted_at      timestamptz  NULL
);
CREATE INDEX IF NOT EXISTS exam_prep_sections_exam_idx ON exam_prep_sections (exam_id, sort_order) WHERE deleted_at IS NULL;

-- every question can belong to a section and point to the page of the book it comes from
ALTER TABLE exam_prep_questions ADD COLUMN IF NOT EXISTS section_id uuid NULL REFERENCES exam_prep_sections(id) ON DELETE SET NULL;
ALTER TABLE exam_prep_questions ADD COLUMN IF NOT EXISTS ref_page integer NULL;
