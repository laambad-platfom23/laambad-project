-- A21 (reports + system review, 2026-11-30): traffic analytics, login history, e-mail log, FAQ, backup runs.
-- Additive and re-runnable (IF NOT EXISTS). Apply BEFORE deploying the code.

-- one visit (a browser tab session: ends after 30 minutes without activity)
CREATE TABLE IF NOT EXISTS visit_sessions (
  id             uuid          PRIMARY KEY,
  visitor_id     uuid          NOT NULL,                 -- random id kept in the browser (no personal data)
  user_id        uuid          NULL,                     -- when signed in
  started_at     timestamptz   NOT NULL DEFAULT now(),
  last_seen_at   timestamptz   NOT NULL DEFAULT now(),
  pages          integer       NOT NULL DEFAULT 0,
  source         varchar(32)   NOT NULL DEFAULT 'direct', -- google | facebook | whatsapp | tiktok | … | direct | other
  referrer_host  varchar(255)  NULL,
  utm_campaign   varchar(120)  NULL,
  landing_path   varchar(500)  NULL,
  device         varchar(16)   NULL,                     -- mobile | tablet | desktop
  country        varchar(8)    NULL
);
CREATE INDEX IF NOT EXISTS visit_sessions_started_idx ON visit_sessions (started_at DESC);
CREATE INDEX IF NOT EXISTS visit_sessions_user_idx ON visit_sessions (user_id, started_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS visit_sessions_visitor_idx ON visit_sessions (visitor_id);

-- every page opened (kept 180 days)
CREATE TABLE IF NOT EXISTS page_views (
  id          uuid          PRIMARY KEY,
  session_id  uuid          NOT NULL,
  visitor_id  uuid          NOT NULL,
  user_id     uuid          NULL,
  path        varchar(500)  NOT NULL,
  created_at  timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS page_views_created_idx ON page_views (created_at DESC);

-- sign-ins (password, Google, passkey, sign-up) and failed password attempts
CREATE TABLE IF NOT EXISTS login_events (
  id          uuid          PRIMARY KEY,
  user_id     uuid          NULL,
  email       varchar(255)  NULL,
  method      varchar(16)   NOT NULL,                  -- password | google | passkey | register
  success     boolean       NOT NULL,
  ip          varchar(64)   NULL,
  user_agent  varchar(300)  NULL,
  country     varchar(8)    NULL,
  created_at  timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_events_created_idx ON login_events (created_at DESC);
CREATE INDEX IF NOT EXISTS login_events_user_idx ON login_events (user_id, created_at DESC) WHERE user_id IS NOT NULL;

-- every e-mail the platform sent (or failed to send); email_log (A4) only de-duplicates notification mails
CREATE TABLE IF NOT EXISTS sent_emails (
  id          uuid          PRIMARY KEY,
  to_email    varchar(255)  NOT NULL,
  subject     varchar(300)  NOT NULL,
  ok          boolean       NOT NULL,
  created_at  timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sent_emails_created_idx ON sent_emails (created_at DESC);

-- FAQ (admin edits; shown on /faq)
CREATE TABLE IF NOT EXISTS faqs (
  id            uuid          PRIMARY KEY,
  question      text          NOT NULL,
  answer        text          NOT NULL,
  category      varchar(80)   NOT NULL DEFAULT 'General',
  sort_order    integer       NOT NULL DEFAULT 0,
  is_published  boolean       NOT NULL DEFAULT true,
  created_at    timestamptz   NOT NULL DEFAULT now(),
  updated_at    timestamptz   NOT NULL DEFAULT now(),
  deleted_at    timestamptz   NULL
);

-- nightly backup + restore test (written by the GitHub Actions backup job)
CREATE TABLE IF NOT EXISTS backup_runs (
  id           uuid          PRIMARY KEY,
  started_at   timestamptz   NOT NULL DEFAULT now(),
  finished_at  timestamptz   NULL,
  status       varchar(16)   NOT NULL DEFAULT 'running', -- running | ok | failed
  size_bytes   bigint        NULL,
  tables       integer       NULL,
  restore_ok   boolean       NULL,
  restore_note text          NULL,
  artifact     varchar(255)  NULL,
  run_url      varchar(500)  NULL
);
CREATE INDEX IF NOT EXISTS backup_runs_started_idx ON backup_runs (started_at DESC);

-- audit log browsing (admin page)
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_user_idx ON audit_logs (user_id, created_at DESC) WHERE user_id IS NOT NULL;
