-- A45: optional sub-sections inside a topic, and "What will be covered" for diplomas.
-- Only adds columns (IF NOT EXISTS): safe to run again. Apply BEFORE deploying the A45 code
-- (Prisma reads the new columns). Run with psql -v ON_ERROR_STOP=1.
BEGIN;

-- a lesson can sit under a sub-heading of its topic (e.g. topic "Chapter 1", sub-section "1.1 Basics");
-- empty = directly under the topic (as before)
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS sub_section varchar(160);

-- diploma landing page: what the program covers, one point per line
ALTER TABLE bundles ADD COLUMN IF NOT EXISTS covers text;

COMMIT;
