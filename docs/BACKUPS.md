# Laambad — backup & recovery

## What runs

- **Nightly** (03:15 Mogadishu = 00:15 UTC), GitHub Actions workflow `.github/workflows/nightly-backup.yml`.
  Its steps are in `.github/scripts/nightly-backup.sh`:
  1. **Privacy check**: the job stops before taking any dump if the GitHub repository is not private (or its
     visibility cannot be read). An Actions artifact of a public repository can be downloaded by anyone.
  2. A `backup_runs` row is written with status `running`. If the database has no `backup_runs` table, the
     job stops here: `BACKUP_DATABASE_URL` points to the wrong database (for example an old Neon branch
     instead of the one the app uses).
  3. `pg_dump` of the whole app database (custom format, compressed), with the **PostgreSQL 18** client (the
     live database is 18).
  4. The dump is **encrypted** (GPG, AES-256, with `BACKUP_PASSPHRASE`). The encrypted file is decrypted
     again and compared with the dump, so a backup that does not open is caught now, not on the day it is
     needed.
  5. **Restore test**: the decrypted copy is restored into an empty **PostgreSQL 18**. The restore must have
     no errors, and the row counts of `users`, `courses`, `enrollments`, `payments`, `lesson_progresses`,
     `certificates` and the number of tables must match the live database. The live counts are taken just
     before and just after the dump; a restored count between the two passes, because people keep using
     the site during the dump.
  6. The encrypted file is kept **30 days** as a private workflow artifact `laambad-db-YYYYMMDD-HHMM` (UTC).
  7. The row is finished: `ok`, or `failed` with the reason (shown on **Dashboard → Backups** under
     "Restore"). A failed run also fails the workflow, and GitHub e-mails the repository owner.
- No connection string, passphrase or admin e-mail is printed in the run log.
- **Neon** keeps its own restore history (point-in-time restore / branches, depending on the plan).

## One-time setup

1. In GitHub → the repository → *Settings → Secrets and variables → Actions → New repository secret*:

   | Secret | Value |
   | --- | --- |
   | `BACKUP_DATABASE_URL` | the app database connection string (`postgresql://…/…?sslmode=require`). Use the **direct** Neon connection (host without `-pooler`): `pg_dump` does not work well through the pooler. The role needs to read every table and to write `backup_runs`; the app's own role does both. It must be the database the app runs on: the job checks for the `backup_runs` table. |
   | `BACKUP_PASSPHRASE` | a long random passphrase, **at least 24 characters** (e.g. the output of `openssl rand -base64 32`). **Store a copy offline** (password manager + paper): without it no backup can be opened. |

2. The workflow file must be on the repository's **default branch**. GitHub runs scheduled workflows only
   from the default branch, and the admin page can only start a workflow that is on the default branch. The
   default branch is `main`; keep it that way (or copy this file to the new default branch).
3. *Actions → Nightly database backup → Run workflow* once, and check that it is green and that the run shows
   on **Dashboard → Backups** as `ok`.
4. Do one real restore by hand (below), once.

The repository must stay **private**. If it is ever made public, the backup refuses to run until it is
private again.

## Back up now (manual backup)

On **Dashboard → Backups**, **Back up now** starts the same job at once (e.g. before fixing data by hand). It
sends the workflow inputs `reason` (kept on the run) and `requested_by` (the admin's e-mail). One-time setup in
**Vercel → Settings → Environment Variables**:

| Variable | Value |
| --- | --- |
| `GITHUB_BACKUP_TOKEN` | a fine-grained GitHub token for this repository with **Actions: Read and write** |
| `GITHUB_BACKUP_REPO` | optional, default `laambad-platfom23/laambad-project` |

At most one manual backup every 10 minutes. The job can also be started in GitHub → Actions → Run workflow;
then the reason is what you type, and the requester is your GitHub user name if you leave it empty.

## Restore a backup

Needs GnuPG and the PostgreSQL **18** client tools (`pg_restore`) on your computer.

1. *Actions → Nightly database backup →* the run → download the artifact `laambad-db-YYYYMMDD-HHMM` and unzip
   it: it holds `laambad-db-YYYYMMDD-HHMM.dump.gpg`.
2. Decrypt it. GnuPG asks for the passphrase, so it does not end up in your shell history:
   `gpg --output laambad.dump --decrypt laambad-db-YYYYMMDD-HHMM.dump.gpg`
3. Restore into a **new, empty** database (a new Neon branch or project, never the live one first):
   `pg_restore --no-owner --no-acl --dbname "<new database url>" laambad.dump`
   It should finish without `error:` lines.
4. Check it: compare a few row counts with the run's note on **Dashboard → Backups**, then point a preview
   deployment's `DATABASE_URL` to it and click through the site. Only then switch.
5. Delete `laambad.dump` from your computer when you are done; it is not encrypted.

## Testing the workflow's script

`bash .github/scripts/nightly-backup.test.sh` runs the script's steps against throw-away PostgreSQL 18
containers (needs Docker; it never touches a real database). It checks a scheduled run, a manual run, a
repository that is not private, a failed restore, a short passphrase and row counts that do not match. The
workflow file itself is only checked by running it in GitHub.

## Not covered by this job

- Uploaded files (course covers, PDFs, images) on Vercel Blob / S3 — they are kept by those services; copy
  them separately if needed.
