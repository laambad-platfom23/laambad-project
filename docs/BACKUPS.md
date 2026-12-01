# Laambad — backup & recovery

## What runs

- **Nightly** (03:15 Mogadishu), GitHub Actions workflow `.github/workflows/nightly-backup.yml`:
  1. `pg_dump` of the whole app database (custom format, compressed).
  2. **Restore test**: the dump is restored into an empty PostgreSQL 17, and the row counts of `users`,
     `courses`, `enrollments`, `payments`, `lesson_progresses` and `certificates` are compared with the live
     database.
  3. The dump is **encrypted** (GPG, AES-256) and kept **30 days** as a private workflow artifact.
  4. The result is written to the `backup_runs` table and shown on **Dashboard → Backups**. A failed run
     also fails the workflow (GitHub e-mails the repository owner).
- **Neon** keeps its own restore history (point-in-time restore / branches, depending on the plan).

## One-time setup

In GitHub → the repository → *Settings → Secrets and variables → Actions → New repository secret*:

| Secret | Value |
| --- | --- |
| `BACKUP_DATABASE_URL` | the app database connection string (`postgresql://…/…?sslmode=require`) |
| `BACKUP_PASSPHRASE` | a long random passphrase — **store a copy offline**; without it no backup can be opened |

Then *Actions → Nightly database backup → Run workflow* once to check it.

## Back up now (manual backup)

On **Dashboard → Backups**, **Back up now** starts the same job at once (e.g. before fixing data by hand), with
a reason that is kept on the run. One-time setup in **Vercel → Settings → Environment Variables**:

| Variable | Value |
| --- | --- |
| `GITHUB_BACKUP_TOKEN` | a fine-grained GitHub token for this repository with **Actions: Read and write** |
| `GITHUB_BACKUP_REPO` | optional, default `laambad-platfom23/laambad-project` |

At most one manual backup every 10 minutes. The job can also be started in GitHub → Actions → Run workflow.

## Restore a backup

1. *Actions → Nightly database backup →* the run → download the artifact `laambad-db-YYYYMMDD-HHMM`.
2. Decrypt:
   `gpg --batch --pinentry-mode loopback --passphrase "<BACKUP_PASSPHRASE>" -d laambad-….dump.gpg > laambad.dump`
3. Restore into a **new, empty** database (a new Neon branch, never the live one first):
   `pg_restore --no-owner --no-acl -d "<new database url>" laambad.dump`
4. Check the app against it (point a preview deployment's `DATABASE_URL` to it), then switch.

## Not covered by this job

- Uploaded files (course covers, PDFs, images) on Vercel Blob / S3 — they are kept by those services; copy
  them separately if needed.
