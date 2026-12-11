-- A82: two team roles without access to money (see src/lib/roles.ts).
--   editor — creates / edits / deletes courses and their content, the catalog, website pictures, discounts, messages
--   staff  — sees every course but only opens / closes it, makes discounts, sends messages
-- Only adds rows (ON CONFLICT DO NOTHING): safe to run again; no existing row is changed.
-- Run with psql -v ON_ERROR_STOP=1.
BEGIN;

INSERT INTO roles (id, created_at, updated_at, name, slug, description)
VALUES
  (gen_random_uuid(), now(), now(), 'Editor', 'editor', 'Content team: courses, catalog, website pictures, discounts, messages. No money, no user accounts.'),
  (gen_random_uuid(), now(), now(), 'Staff', 'staff', 'Office team: opens / closes courses, discounts, messages. No money, no course editing.')
ON CONFLICT (slug) DO NOTHING;

-- the same basic permission keys as an instructor (courses.manage only for the editor)
INSERT INTO role_permissions (permission_id, role_id)
SELECT p.id, r.id
FROM roles r
JOIN permissions p ON p.key IN ('courses.read', 'files.upload', 'notifications.read', 'research.read')
WHERE r.slug IN ('editor', 'staff')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (permission_id, role_id)
SELECT p.id, r.id
FROM roles r
JOIN permissions p ON p.key = 'courses.manage'
WHERE r.slug = 'editor'
ON CONFLICT DO NOTHING;

COMMIT;
