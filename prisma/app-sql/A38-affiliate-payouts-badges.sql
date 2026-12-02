-- A38: affiliate balance + withdrawals, and streak badges with gifts.
-- Only adds tables / columns (IF NOT EXISTS): safe to run again. Apply BEFORE deploying the A38 code
-- (Prisma reads the new columns). Run with psql -v ON_ERROR_STOP=1.
BEGIN;

-- ── affiliates: money collects in a balance; the affiliate asks for a withdrawal (min = payout_settings) ──
CREATE TABLE IF NOT EXISTS affiliate_withdrawals (
  id            uuid PRIMARY KEY,
  affiliate_id  uuid NOT NULL REFERENCES affiliates(id),
  user_id       uuid NOT NULL REFERENCES users(id),
  amount        numeric(12,2) NOT NULL,
  currency      varchar(8) NOT NULL DEFAULT 'USD',
  method        varchar(32) NOT NULL,
  account       varchar(255) NOT NULL,
  account_name  varchar(255),
  note          text,
  -- pending | paid | rejected | cancelled
  status        varchar(16) NOT NULL DEFAULT 'pending',
  admin_note    text,
  reference     varchar(255),
  created_at    timestamptz NOT NULL DEFAULT now(),
  processed_at  timestamptz,
  processed_by  uuid
);
CREATE INDEX IF NOT EXISTS affiliate_withdrawals_aff_idx ON affiliate_withdrawals (affiliate_id, created_at DESC);
CREATE INDEX IF NOT EXISTS affiliate_withdrawals_status_idx ON affiliate_withdrawals (status, created_at DESC);

-- the commissions a withdrawal pays out; approved_at = when it became available (admin, or 14 days after the sale)
ALTER TABLE affiliate_commissions ADD COLUMN IF NOT EXISTS withdrawal_id uuid;
ALTER TABLE affiliate_commissions ADD COLUMN IF NOT EXISTS approved_at timestamptz;
CREATE INDEX IF NOT EXISTS affiliate_commissions_withdrawal_idx ON affiliate_commissions (withdrawal_id);

-- "your balance can be withdrawn" is sent once (cleared by the next withdrawal); the last payout account is remembered
ALTER TABLE affiliates ADD COLUMN IF NOT EXISTS balance_alert_at timestamptz;
ALTER TABLE affiliates ADD COLUMN IF NOT EXISTS payout_method varchar(32);
ALTER TABLE affiliates ADD COLUMN IF NOT EXISTS payout_account varchar(255);
ALTER TABLE affiliates ADD COLUMN IF NOT EXISTS payout_name varchar(255);

-- ── streak badges: levels an admin names (e.g. 7 days = "7-Day Warrior"), each with an optional gift ──
CREATE TABLE IF NOT EXISTS streak_badges (
  id              uuid PRIMARY KEY,
  title           varchar(80) NOT NULL,
  days            integer NOT NULL UNIQUE CHECK (days BETWEEN 1 AND 3650),
  description     varchar(300),
  icon            varchar(24) NOT NULL DEFAULT 'flame',
  -- none | coupon (personal % off code) | course (free enrollment) | text (a message, e.g. a prize to collect)
  gift_type       varchar(16) NOT NULL DEFAULT 'none',
  gift_percent    integer CHECK (gift_percent IS NULL OR gift_percent BETWEEN 1 AND 100),
  gift_course_id  uuid REFERENCES courses(id),
  gift_text       varchar(500),
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_badges (
  id           uuid PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES users(id),
  badge_id     uuid NOT NULL REFERENCES streak_badges(id),
  earned_at    timestamptz NOT NULL DEFAULT now(),
  streak_days  integer,
  -- what the gift was when it was given (coupon code, course title or the message)
  gift_type    varchar(16),
  gift_detail  varchar(500),
  CONSTRAINT user_badges_user_badge_uq UNIQUE (user_id, badge_id)
);
CREATE INDEX IF NOT EXISTS user_badges_user_idx ON user_badges (user_id, earned_at DESC);

-- the starting levels (an admin can rename, change, add or switch them off)
INSERT INTO streak_badges (id, title, days, description, icon) VALUES
  ('a3800000-0000-4000-8000-000000000007', '7-Day Warrior',     7,   'Completed 7 consecutive days of learning', 'flame'),
  ('a3800000-0000-4000-8000-000000000014', '14-Day Achiever',   14,  'Two weeks of consistent learning', 'zap'),
  ('a3800000-0000-4000-8000-000000000030', '30-Day Champion',   30,  'Kept a 30-day learning streak', 'star'),
  ('a3800000-0000-4000-8000-000000000060', '60-Day Master',     60,  '60 consecutive days of learning', 'gem'),
  ('a3800000-0000-4000-8000-000000000090', '90-Day Expert',     90,  'Three months of dedication', 'sparkles'),
  ('a3800000-0000-4000-8000-000000000100', '100-Day Legend',    100, '100 days of continuous learning', 'crown'),
  ('a3800000-0000-4000-8000-000000000180', '180-Day Titan',     180, 'Half a year of unwavering commitment', 'shield'),
  ('a3800000-0000-4000-8000-000000000200', '200-Day Centurion', 200, '200 consecutive days — a truly extraordinary commitment', 'award'),
  ('a3800000-0000-4000-8000-000000000365', '365-Day Hero',      365, 'A whole year of learning every day', 'trophy')
ON CONFLICT (days) DO NOTHING;

COMMIT;
