# Laambad — E-Learning Platform

Laambad (<https://laambad.online>) is an online learning platform for Somali learners: video courses,
diplomas, e-books with an in-app reader, exam preparation, live classes, certificates and payments with
local mobile money.

This repository holds the whole web application, the pages **and** the API, as one Next.js project
deployed on Vercel with a PostgreSQL database on Neon.

## Tech stack

| Area | Tools |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Database | PostgreSQL (Neon) through Prisma 6 |
| Styling | Tailwind CSS 3, Radix UI / shadcn-style components, next-themes (light / dark) |
| Data on the page | TanStack React Query 5, Zustand 5 (signed-in user, cart) |
| Validation | zod |
| Auth | JWT access + refresh tokens (`jose`), e-mail / WhatsApp codes, Google sign-in, passkeys |
| Files | Vercel Blob (or S3-compatible storage) |
| Video | VdoCipher (protected playback) |
| Payments | WaafiPay (EVC Plus, Zaad, Sahal, …) and manual payments |
| E-mail / WhatsApp | Resend, Twilio |
| E-books | pdf.js reader (read in the app, never downloaded) |
| AI (optional) | Claude or an OpenAI-compatible model for "Ask AI" and question writing; OpenRouter / Azure for the reading voice |

## Getting started

Requirements: **Node.js 20 or newer** (22 recommended) and a PostgreSQL database for development
(a Neon development branch is the easiest). Never point a development machine at the production database.

```bash
git clone <this repository>
cd Laambad-frontend
npm ci                      # also runs "prisma generate"
cp .env.local.example .env.local
# fill in DATABASE_URL (development database), JWT_SECRET and JWT_REFRESH_SECRET
npm run dev                 # http://localhost:3000
```

Every other service (e-mail, WhatsApp, payments, video, AI, storage) is optional in development: when its
keys are empty, that feature is switched off or falls back (for example, sign-in codes are only e-mailed).
The full list of settings, with a comment for each, is in [`.env.example`](.env.example).

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (`prisma generate` + `next build`) |
| `npm start` | Runs the production build |
| `npm run lint` | ESLint |
| `node scripts/apply-app-sql.mjs <file> [--dry-run]` | Retired with `prisma/app-sql/` (H1); kept only for the rehearsal branch until cutover |
| `npm run test:db` | Starts (or reuses) the test Postgres in Docker on `localhost:55432` and builds a fresh test database from `prisma/migrations` (`prisma migrate deploy`) |
| `npm test` | Runs the Vitest suite against that database (run `npm run test:db` first; database tests stop with a message when it is not built from the current `prisma/migrations`) |
| `npm run worktree -- add <id> <branch>` / `remove <id>` | One worktree per ticket in `../laambad-<id>`: a branch from `origin/main`, `node_modules` linked to this checkout's, its own test database; `remove` takes all of it down (the link first) and deletes the merged local branch |
| `npm run migrate:live -- status\|baseline\|deploy` | Applies Prisma migrations to a real database, with schema checks first (see Deployment) |
| `npm run test:unit` | Runs only the tests that need no database (`*.unit.test.ts`), so no Docker needed |
| `npm run typecheck` | TypeScript check (`tsc -p tsconfig.typecheck.json`) |
| `npm run check` | Typecheck, lint and tests in one go: run it before every commit you push |
| `bash .github/scripts/nightly-backup.test.sh` | Tests the nightly backup script against throw-away PostgreSQL 18 containers (Docker); not part of `npm run check` (see `docs/BACKUPS.md`) |

### Tests

Tests live in `test/`. They call the API dispatcher in-process (`test/harness/api.ts`) with fixture users
and real tokens (`fixtures.ts`, `tokens.ts`). Every table is emptied before each test file, and files run
one after another. A test file that needs no database is named `*.unit.test.ts`: it skips the database
reset and runs with `npm run test:unit` even when Docker is down. Every other `*.test.ts` file gets the
database. The suite only runs when `TEST_DATABASE_URL` points at localhost, so it can never reach
the database in `.env.local`. By default each checkout gets its own database in the shared container,
named after the checkout folder (`laambad-project` → `laambad_test_laambad_project`), so tests in two git
worktrees never empty each other's tables; `npm run test:db` creates it. Worktrees share this checkout's
`node_modules`, so a `npx prisma generate` in one replaces the Prisma client for all: database tests stop with
a message when the client was generated from another schema. Local uploads go to a temporary folder (`LOCAL_UPLOAD_DIR`), never
`public/uploads`. Run `npm run test:db` again after a new migration: it recreates the test database. If `npm run test:db` says Docker did not
answer, the Docker engine is stuck: restart Docker Desktop.

Every pull request to `main` runs `npm run check` on GitHub Actions (`.github/workflows/check.yml`), with
its own Postgres.

## Project structure

```
src/
├── app/                 Pages, one folder per URL (dashboard/ = signed-in area, api/ = the API entry)
├── components/          UI: ui/ (shared building blocks) and one folder per area (home, courses, books …)
├── hooks/               React hooks
├── lib/                 Helpers shared by browser and server (formatting, auth tokens, brand texts)
├── server/              The API: router.ts → routes/<area>.ts → services/<area>.ts (business logic + database)
├── services/api/        Browser-side API calls, one file per area
├── store/               Client state (signed-in user, cart)
└── types/               Shared TypeScript types
prisma/
├── schema.prisma        Database schema (matches the live database)
├── migrations/          Prisma Migrate history; 0_baseline = the live schema on 13 Dec 2026
└── app-sql/             Retired: the hand-applied changes before Prisma Migrate (see its README)
scripts/                 One-off and maintenance scripts
docs/                    ARCHITECTURE.md (where things live), BACKUPS.md (backup and recovery)
```

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Deployment

- **Vercel** builds and deploys every push to the deployment branch; settings come from Vercel's
  Environment Variables (names in [`.env.example`](.env.example)).
- Scheduled jobs (reminders, digests) are declared in [`vercel.json`](vercel.json) and protected by `CRON_SECRET`.
- The WaafiPay unconfirmed-payments job runs every 10 minutes from GitHub Actions
  ([`.github/workflows/waafi-unconfirmed.yml`](.github/workflows/waafi-unconfirmed.yml)), because Vercel Hobby crons run
  only once a day. It needs the repository variable `APP_URL` and the repository secret `CRON_SECRET` (same value as in
  Vercel); without them it is skipped with a warning. Admins handle the payments it finds on
  `/dashboard/unconfirmed-payments`.
- Database changes are Prisma migrations (`prisma/migrations/`). They are applied to the app's database (the
  Neon branch Vercel's `DATABASE_URL` uses) **before the PR is merged**, because Vercel deploys on merge. Always
  through `npm run migrate:live` (header of [`scripts/migrate-live.mjs`](scripts/migrate-live.mjs)), with the
  direct connection string (not `-pooler`) from a file outside the repo:
  ```
  npm run test:db                                                  # the scratch database it compares with
  node --env-file=../db.env scripts/migrate-live.mjs status        # what is recorded and pending; no writes
  node --env-file=../db.env scripts/migrate-live.mjs deploy --confirm-host=<host>
  ```
  `../db.env` holds one line, `DATABASE_URL=postgresql://…`. `--confirm-host` answers the "type the database
  host" question, which a non-interactive shell cannot (the host must still match). `deploy` prints the SQL
  first. `baseline` is once per existing database; it records `0_baseline` only if the database matches it
  exactly. An empty database (the new Neon project at cutover) gets the whole history from `deploy`.
- `npm run build` on Vercel stops when this code needs a migration the database has not recorded
  ([`scripts/migrations-before-deploy.mjs`](scripts/migrations-before-deploy.mjs)): the live deployment stays
  live. Apply the migration, then redeploy. It only reads `_prisma_migrations`; off Vercel it is skipped.
- Nightly encrypted database backups with a restore test: see [`docs/BACKUPS.md`](docs/BACKUPS.md).

## Security

- **No secrets are stored in this repository.** API keys, database passwords and signing secrets live only in
  Vercel's Environment Variables; `.env*` files are ignored by git (only the `*.example` files, with empty
  values, are committed).
- Passwords are hashed; sessions use short-lived access tokens with rotating refresh tokens.
- Every API request is checked on the server for sign-in, role and ownership (`src/server/routes/*`);
  incoming data is checked before it is saved (zod schemas for the main forms).
- Paid content is never exposed as a public file: e-books are streamed to the in-app reader only, and videos
  play through VdoCipher with signed, short-lived links.
- Admin actions and sign-ins are written to audit / login logs (Dashboard → Reports).

To report a security problem, please e-mail **Laambad99@gmail.com** instead of opening a public issue.

## License

© Laambad. All rights reserved. This code is proprietary; it may not be copied, used or distributed without
written permission.
