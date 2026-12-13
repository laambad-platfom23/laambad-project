# prisma/app-sql — retired (H1, 13 Dec 2026)

These `A*.sql` files are the history of the database schema **before Prisma Migrate**. They were applied by
hand, in order, to the live branch (`rehearsal-app`).

**Do not add new files here.** From H1 on, every schema change is a Prisma migration in
`prisma/migrations/` (`npx prisma migrate dev --name <change>` on a local database). Prisma does not see partial or
expression indexes or CHECK constraints: write those by hand into the migration's SQL (`--create-only`, then edit).

- `prisma/migrations/0_baseline/migration.sql` is the live schema as it was on 13 Dec 2026,
  taken from the live database with `pg_dump --schema-only` (see the comment at the top of that file).
  It keeps what `schema.prisma` cannot express: partial and expression indexes, CHECK constraints.
- On the live database the baseline is only **marked** applied (`npx prisma migrate resolve --applied
  0_baseline`); later migrations go there with `npx prisma migrate deploy`. The owner runs these, never a
  Claude session, and never `next build`.
- A new, empty database (tests, the new Neon project at cutover) gets the whole schema with
  `npx prisma migrate deploy`.
- `scripts/apply-app-sql.mjs` stays only for the rehearsal branch until cutover. Do not use it for new
  changes.

The files stay because code comments point at them (for example "see A48") to explain why a table or
column exists.
