-- A20 (review table, 2026-11-30): refund to account balance (wallet), Exam Prep products, campaign designs.
-- Additive and re-runnable (IF NOT EXISTS). Apply BEFORE deploying the code: Prisma selects the new
-- campaigns columns.

-- the design of a campaign's home page slide / pop-up
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS slider_style varchar(16) NOT NULL DEFAULT 'gradient';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS popup_style varchar(16) NOT NULL DEFAULT 'classic';

-- account balance: every change is one row (+ refund credit, − purchase with balance, ± admin correction).
-- balance = sum(amount). A refund credit is written once per payment.
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id          uuid          PRIMARY KEY,
  user_id     uuid          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount      numeric(16,2) NOT NULL,
  kind        varchar(24)   NOT NULL,            -- refund | purchase | adjust
  payment_id  uuid          NULL,                -- the refunded course payment / the payment bought with balance
  course_id   uuid          NULL,
  exam_prep_purchase_id uuid NULL,
  reason      text          NULL,
  watched_percent integer   NULL,                -- for a refund: how much of the course was watched
  created_by  uuid          NULL,
  created_at  timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wallet_transactions_user_idx ON wallet_transactions (user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS wallet_transactions_refund_once ON wallet_transactions (payment_id) WHERE kind = 'refund';

-- Exam Prep: a practice exam sold like a course / a book
CREATE TABLE IF NOT EXISTS exam_preps (
  id                 uuid          PRIMARY KEY,
  title              varchar(200)  NOT NULL,
  slug               varchar(220)  NOT NULL UNIQUE,
  description        text          NULL,
  cover_url          varchar(1024) NULL,
  instructor_id      uuid          NOT NULL REFERENCES users(id),
  course_id          uuid          NULL REFERENCES courses(id) ON DELETE SET NULL,  -- optional: free for that course's students
  is_free            boolean       NOT NULL DEFAULT false,
  price              numeric(16,2) NOT NULL DEFAULT 0,
  sale_price         numeric(16,2) NULL,
  currency           varchar(8)    NOT NULL DEFAULT 'USD',
  time_limit_minutes integer       NULL,
  pass_percent       integer       NOT NULL DEFAULT 50,
  shuffle_questions  boolean       NOT NULL DEFAULT true,
  status             varchar(16)   NOT NULL DEFAULT 'draft',   -- draft | pending | published | rejected
  review_note        text          NULL,
  created_at         timestamptz   NOT NULL DEFAULT now(),
  updated_at         timestamptz   NOT NULL DEFAULT now(),
  deleted_at         timestamptz   NULL
);
CREATE INDEX IF NOT EXISTS exam_preps_status_idx ON exam_preps (status) WHERE deleted_at IS NULL;

-- a question: mcq | true_false | fill_blank | matching; the answer key lives in data (never sent to students)
CREATE TABLE IF NOT EXISTS exam_prep_questions (
  id           uuid        PRIMARY KEY,
  exam_id      uuid        NOT NULL REFERENCES exam_preps(id) ON DELETE CASCADE,
  type         varchar(16) NOT NULL,
  prompt       text        NOT NULL,
  data         jsonb       NOT NULL DEFAULT '{}'::jsonb,
  explanation  text        NULL,
  points       integer     NOT NULL DEFAULT 1,
  sort_order   integer     NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz NULL
);
CREATE INDEX IF NOT EXISTS exam_prep_questions_exam_idx ON exam_prep_questions (exam_id, sort_order) WHERE deleted_at IS NULL;

-- who bought an exam prep (free, WaafiPay or account balance)
CREATE TABLE IF NOT EXISTS exam_prep_purchases (
  id           uuid          PRIMARY KEY,
  exam_id      uuid          NOT NULL REFERENCES exam_preps(id) ON DELETE CASCADE,
  user_id      uuid          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount       numeric(16,2) NOT NULL DEFAULT 0,
  currency     varchar(8)    NOT NULL DEFAULT 'USD',
  status       varchar(16)   NOT NULL DEFAULT 'pending',   -- pending | paid | failed | refunded
  provider     varchar(16)   NOT NULL,                     -- free | waafi | wallet
  provider_ref varchar(255)  NULL,
  paid_at      timestamptz   NULL,
  created_at   timestamptz   NOT NULL DEFAULT now(),
  updated_at   timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exam_prep_purchases_user_idx ON exam_prep_purchases (user_id, exam_id);

-- one try at an exam prep (answers + the score)
CREATE TABLE IF NOT EXISTS exam_prep_attempts (
  id            uuid        PRIMARY KEY,
  exam_id       uuid        NOT NULL REFERENCES exam_preps(id) ON DELETE CASCADE,
  user_id       uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_ids  uuid[]      NOT NULL DEFAULT '{}',
  answers       jsonb       NULL,
  score         integer     NOT NULL DEFAULT 0,
  max_score     integer     NOT NULL DEFAULT 0,
  percent       integer     NOT NULL DEFAULT 0,
  passed        boolean     NOT NULL DEFAULT false,
  started_at    timestamptz NOT NULL DEFAULT now(),
  submitted_at  timestamptz NULL
);
CREATE INDEX IF NOT EXISTS exam_prep_attempts_user_idx ON exam_prep_attempts (user_id, exam_id, started_at DESC);

-- platform default commission → 50 % instructor / 50 % Laambad (Instructor Terms), from now on.
-- Earlier sales keep the rate in force when they were made; instructors with their own rate keep it.
INSERT INTO commission_rates (id, user_id, instructor_rate, effective_from, note)
SELECT gen_random_uuid(), NULL, 50, now(), 'A20: Instructor Terms 50/50'
WHERE NOT EXISTS (SELECT 1 FROM commission_rates WHERE user_id IS NULL AND note = 'A20: Instructor Terms 50/50');
