-- A18 (admin/finance list 2026-11-29): instructor commission + earnings + withdrawals, global discount campaigns
-- (homepage slider / pop-up), notification on/off rules.
-- Additive and re-runnable (IF NOT EXISTS / WHERE NOT EXISTS). Apply BEFORE deploying the code: Prisma selects the
-- new instructor_earnings / instructor_withdrawals columns.

-- ── Earnings of sales made in this app (the 11k Tutor rows keep payment_id / book_order_id NULL) ──
ALTER TABLE instructor_earnings ADD COLUMN IF NOT EXISTS payment_id uuid NULL;
ALTER TABLE instructor_earnings ADD COLUMN IF NOT EXISTS book_order_id uuid NULL;
ALTER TABLE instructor_earnings ADD COLUMN IF NOT EXISTS book_id uuid NULL;
ALTER TABLE instructor_earnings ADD COLUMN IF NOT EXISTS paid_at timestamptz NULL;
ALTER TABLE instructor_earnings ADD COLUMN IF NOT EXISTS updated_at timestamptz NULL;
CREATE UNIQUE INDEX IF NOT EXISTS instructor_earnings_payment_uq ON instructor_earnings (payment_id) WHERE payment_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS instructor_earnings_book_order_uq ON instructor_earnings (book_order_id) WHERE book_order_id IS NOT NULL;

-- ── Withdrawal requests made in this app (the 238 Tutor rows keep their method_data) ──
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS method varchar(32) NULL;
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS account varchar(255) NULL;
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS account_name varchar(255) NULL;
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS note text NULL;
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS admin_note text NULL;
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS reference varchar(255) NULL;
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS processed_at timestamptz NULL;
ALTER TABLE instructor_withdrawals ADD COLUMN IF NOT EXISTS processed_by uuid NULL;

-- ── Commission: the instructor's share (%) from a date on; user_id NULL = the platform default ──
CREATE TABLE IF NOT EXISTS commission_rates (
  id              uuid          PRIMARY KEY,
  user_id         uuid          NULL REFERENCES users(id) ON DELETE CASCADE,
  instructor_rate numeric(5,2)  NOT NULL CHECK (instructor_rate >= 0 AND instructor_rate <= 100),
  effective_from  timestamptz   NOT NULL,
  note            text          NULL,
  created_by      uuid          NULL,
  created_at      timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS commission_rates_user_idx ON commission_rates (user_id, effective_from DESC);

-- platform default = the most used rate on the old site (60 % instructor / 40 % platform)
INSERT INTO commission_rates (id, user_id, instructor_rate, effective_from, note)
SELECT gen_random_uuid(), NULL, 60, '2000-01-01T00:00:00Z', 'Default from the old site (Tutor LMS)'
WHERE NOT EXISTS (SELECT 1 FROM commission_rates WHERE user_id IS NULL);

-- every instructor keeps the rate of their latest sale on the old site (their contract so far)
INSERT INTO commission_rates (id, user_id, instructor_rate, effective_from, note)
SELECT gen_random_uuid(), x.user_id, x.instructor_rate, '2000-01-01T00:00:00Z', 'Rate of the latest sale on the old site (Tutor LMS)'
FROM (
  SELECT DISTINCT ON (e.user_id) e.user_id, e.instructor_rate
  FROM instructor_earnings e
  JOIN users u ON u.id = e.user_id
  JOIN roles r ON r.id = u.role_id AND r.slug = 'instructor'
  WHERE e.instructor_rate IS NOT NULL AND e.payment_id IS NULL AND e.book_order_id IS NULL
  ORDER BY e.user_id, e.created_at DESC
) x
WHERE NOT EXISTS (SELECT 1 FROM commission_rates c WHERE c.user_id = x.user_id);

-- one row of payout settings
CREATE TABLE IF NOT EXISTS payout_settings (
  id              smallint      PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  min_withdrawal  numeric(16,2) NOT NULL DEFAULT 10,
  updated_at      timestamptz   NOT NULL DEFAULT now(),
  updated_by      uuid          NULL
);
INSERT INTO payout_settings (id) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM payout_settings);

-- ── Global discount campaigns (+ homepage slider / pop-up) ──
CREATE TABLE IF NOT EXISTS campaigns (
  id            uuid          PRIMARY KEY,
  title         varchar(160)  NOT NULL,
  -- % off the price (0 = an announcement only: slider / pop-up without a discount)
  percent_off   integer       NOT NULL DEFAULT 0 CHECK (percent_off >= 0 AND percent_off <= 90),
  -- all | courses | books
  applies_to    varchar(16)   NOT NULL DEFAULT 'all',
  -- only these courses (empty = every course)
  course_ids    uuid[]        NOT NULL DEFAULT '{}',
  starts_at     timestamptz   NOT NULL,
  ends_at       timestamptz   NOT NULL,
  is_active     boolean       NOT NULL DEFAULT true,
  show_slider   boolean       NOT NULL DEFAULT true,
  show_popup    boolean       NOT NULL DEFAULT false,
  headline      varchar(200)  NULL,
  message       text          NULL,
  image_url     varchar(1024) NULL,
  cta_label     varchar(60)   NULL,
  cta_link      varchar(500)  NULL,
  created_by    uuid          NULL,
  created_at    timestamptz   NOT NULL DEFAULT now(),
  updated_at    timestamptz   NOT NULL DEFAULT now(),
  deleted_at    timestamptz   NULL
);
CREATE INDEX IF NOT EXISTS campaigns_window_idx ON campaigns (starts_at, ends_at) WHERE deleted_at IS NULL;

-- ── Notification rules: an admin turns a kind of notification on / off (in-app and e-mail) ──
CREATE TABLE IF NOT EXISTS notification_rules (
  kind        varchar(40)  PRIMARY KEY,
  in_app      boolean      NOT NULL DEFAULT true,
  email       boolean      NOT NULL DEFAULT true,
  updated_at  timestamptz  NOT NULL DEFAULT now(),
  updated_by  uuid         NULL
);
