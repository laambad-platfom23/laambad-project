-- A25 (2026-12-01): student / instructor dashboards + business features.
-- Additive and re-runnable. Apply BEFORE deploying the code (Prisma selects the new columns).

-- instructor public profile + affiliate attribution
ALTER TABLE users ADD COLUMN IF NOT EXISTS headline varchar(160) NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio text NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS qualifications text NULL;      -- one per line
ALTER TABLE users ADD COLUMN IF NOT EXISTS cover_url varchar(1024) NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by uuid NULL;         -- affiliates.id
ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_at timestamptz NULL;

-- course preview video, SEO, training provider
ALTER TABLE courses ADD COLUMN IF NOT EXISTS promo_video_url varchar(1024) NULL;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS seo_title varchar(160) NULL;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS seo_description varchar(320) NULL;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS provider_id uuid NULL;

-- notification channels an admin can switch off per kind
ALTER TABLE notification_rules ADD COLUMN IF NOT EXISTS whatsapp boolean NOT NULL DEFAULT true;
ALTER TABLE notification_rules ADD COLUMN IF NOT EXISTS push boolean NOT NULL DEFAULT true;

-- wishlist
CREATE TABLE IF NOT EXISTS wishlists (
  user_id    uuid NOT NULL,
  course_id  uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_id)
);

-- lesson comments (students discuss one lesson; replies one level deep)
CREATE TABLE IF NOT EXISTS lesson_comments (
  id         uuid PRIMARY KEY,
  lesson_id  uuid NOT NULL,
  course_id  uuid NOT NULL,
  user_id    uuid NOT NULL,
  parent_id  uuid NULL,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz NULL
);
CREATE INDEX IF NOT EXISTS lesson_comments_lesson_idx ON lesson_comments (lesson_id, created_at);

-- training providers (institutions offering courses)
CREATE TABLE IF NOT EXISTS training_providers (
  id          uuid PRIMARY KEY,
  name        varchar(200) NOT NULL,
  slug        varchar(220) NOT NULL UNIQUE,
  logo_url    varchar(1024) NULL,
  website     varchar(500) NULL,
  description text NULL,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz NULL
);

-- browser push subscriptions (one per browser)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id         uuid PRIMARY KEY,
  user_id    uuid NULL,
  endpoint   text NOT NULL UNIQUE,
  p256dh     varchar(200) NOT NULL,
  auth       varchar(100) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_ok_at timestamptz NULL,
  fail_count int NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);

-- affiliate system
CREATE TABLE IF NOT EXISTS affiliates (
  id         uuid PRIMARY KEY,
  user_id    uuid NOT NULL UNIQUE,
  code       varchar(32) NOT NULL UNIQUE,
  rate       numeric(5,2) NULL,                 -- null = the default rate
  status     varchar(16) NOT NULL DEFAULT 'active', -- active | paused
  clicks     int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS affiliate_commissions (
  id           uuid PRIMARY KEY,
  affiliate_id uuid NOT NULL,
  order_kind   varchar(8) NOT NULL,              -- course | book
  order_id     uuid NOT NULL,
  buyer_id     uuid NOT NULL,
  amount       numeric(12,2) NOT NULL,
  rate         numeric(5,2) NOT NULL,
  commission   numeric(12,2) NOT NULL,
  currency     varchar(8) NOT NULL DEFAULT 'USD',
  status       varchar(16) NOT NULL DEFAULT 'pending', -- pending | approved | paid | void
  reference    varchar(200) NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  paid_at      timestamptz NULL,
  UNIQUE (order_kind, order_id)
);
CREATE INDEX IF NOT EXISTS affiliate_commissions_aff_idx ON affiliate_commissions (affiliate_id, created_at);
