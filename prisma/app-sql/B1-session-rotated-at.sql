-- B1 — a used refresh token's session row is kept and marked rotated, so a second use of it can be told
-- apart from a session that was ended (password or role change, deactivation, sign-out). Only the
-- second use of a rotated token ends every session of that user. Additive only and idempotent.
-- Apply BEFORE deploying the code:
--   node scripts/apply-app-sql.mjs prisma/app-sql/B1-session-rotated-at.sql [--dry-run]
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS rotated_at timestamptz NULL;
