-- A48: WhatsApp through Twilio — sign-in / reset codes on WhatsApp (by choice, verified number only),
-- a delivery log fed by Twilio's status webhook, and e-mail fallback when WhatsApp fails.
-- Only adds columns / a table (IF NOT EXISTS): safe to run again. The app keeps working without it
-- (codes then simply go by e-mail), but apply it BEFORE deploying A48 so the new features work.
-- Run with psql -v ON_ERROR_STOP=1.
BEGIN;

-- where sign-in and password-reset codes go: 'email' (default) | 'whatsapp' | 'both'
-- (no DO blocks / dollar quoting: scripts/apply-app-sql.mjs splits on ";" at line end)
ALTER TABLE users ADD COLUMN IF NOT EXISTS notify_channel varchar(10) NOT NULL DEFAULT 'email'
  CONSTRAINT users_notify_channel_chk CHECK (notify_channel IN ('email', 'whatsapp', 'both'));

-- the WhatsApp number the person proved with a code (codes only ever go to this exact number)
ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_verified_phone varchar(30);
ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_verified_at timestamptz;

-- which way a code was sent: 'email' | 'whatsapp' | 'both' (a WhatsApp-only code does not prove the e-mail)
ALTER TABLE email_codes ADD COLUMN IF NOT EXISTS channel varchar(10) NOT NULL DEFAULT 'email';

-- every WhatsApp message sent through Twilio, updated by the status webhook
CREATE TABLE IF NOT EXISTS message_log (
  id          uuid PRIMARY KEY,
  user_id     uuid REFERENCES users(id) ON DELETE CASCADE,
  channel     varchar(10)  NOT NULL,             -- 'whatsapp' | 'email'
  template    varchar(40)  NOT NULL,             -- loginCode | passwordReset | verifyWhatsapp | accountAlert
  provider_id varchar(64),                       -- Twilio Message SID (SM…)
  status      varchar(20)  NOT NULL DEFAULT 'queued', -- queued/sent/delivered/read/failed/undelivered
  error_code  varchar(16),
  payload     text,                              -- AES-256-GCM encrypted; what to send by e-mail if WhatsApp fails; cleared when done
  code_id     uuid,                              -- email_codes.id for code messages
  fallback_at timestamptz,                       -- when the e-mail fallback was sent (at most once)
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS message_log_provider_uq ON message_log (provider_id) WHERE provider_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS message_log_created_idx ON message_log (created_at DESC);
CREATE INDEX IF NOT EXISTS message_log_user_idx ON message_log (user_id, created_at DESC);

COMMIT;
