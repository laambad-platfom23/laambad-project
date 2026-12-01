-- A23 (review, 2026-12-01): "Back up now" — an admin starts a backup before fixing data; the run records why.
-- Additive and re-runnable. Apply BEFORE deploying the code (Prisma selects the new columns).
ALTER TABLE backup_runs ADD COLUMN IF NOT EXISTS trigger varchar(16) NOT NULL DEFAULT 'scheduled'; -- scheduled | manual
ALTER TABLE backup_runs ADD COLUMN IF NOT EXISTS note text NULL;                                   -- why (manual)
ALTER TABLE backup_runs ADD COLUMN IF NOT EXISTS requested_by varchar(255) NULL;                   -- e-mail of the admin
