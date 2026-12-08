-- A68: sign-in / reset codes go to BOTH e-mail and WhatsApp by default (Settings → Login codes).
-- A code still goes to WhatsApp only when the number is confirmed (server/message-delivery.ts codeTarget),
-- so people without a confirmed number keep getting e-mail only. Safe to run again.
-- Run with psql -v ON_ERROR_STOP=1.
BEGIN;

ALTER TABLE users ALTER COLUMN notify_channel SET DEFAULT 'both';
-- 'email' was the old default (A48); move everyone on it to 'both'
UPDATE users SET notify_channel = 'both' WHERE notify_channel = 'email';

COMMIT;
