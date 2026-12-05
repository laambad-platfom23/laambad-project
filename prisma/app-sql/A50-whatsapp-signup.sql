-- A50: students who sign up (form or Google) or sign in with Google must confirm a WhatsApp number with a
-- code before they continue; no WhatsApp → they choose "verify by e-mail instead" (skipped).
-- Only adds columns (IF NOT EXISTS): safe to run again. Apply A48 first, then this, then deploy.
-- Run with psql -v ON_ERROR_STOP=1.
BEGIN;

-- when this person was asked to confirm a WhatsApp number (sign-up / Google sign-in while the check is on)
ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_required_at timestamptz;
-- when they chose "I don't have WhatsApp — verify by e-mail instead"
ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_skipped_at timestamptz;

COMMIT;
