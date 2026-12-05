-- A52: a diploma (bundle) can have an intro video (YouTube / Vimeo / VdoCipher / MP4 link) on its page.
-- Only adds a column (IF NOT EXISTS): safe to run again. Apply BEFORE deploying A52 (Prisma reads the column).
-- Run with psql -v ON_ERROR_STOP=1.
BEGIN;

ALTER TABLE bundles ADD COLUMN IF NOT EXISTS intro_video_url varchar(1024);

COMMIT;
