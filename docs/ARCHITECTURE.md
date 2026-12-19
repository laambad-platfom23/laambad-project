# Laambad — where things live

Next.js 15 (App Router) + Prisma (PostgreSQL on Neon). One codebase serves the pages and the API.

## Pages and UI

| Folder | What is in it |
|---|---|
| `src/app/` | Pages (one folder per URL). `src/app/dashboard/*` is the signed-in dashboard. |
| `src/components/ui/` | Small shared building blocks (button, card, dialog, input …). |
| `src/components/<area>/` | Parts of one area: `landing`, `courses`, `checkout`, `dashboard`, `learning`, `books`, `exam-prep`, `programs`, `layout` … |
| `src/hooks/` | React hooks (auth, site settings, paging …). |
| `src/services/api/` | Browser-side API calls (one file per area). |
| `src/store/` | Client state (signed-in user, cart). |
| `src/lib/` | Helpers used on both sides (formatting, auth tokens, brand texts in `laambad-*.ts`). |

## API (server)

```
/api/*  →  src/app/api/[...path]/route.ts
        →  src/server/router.ts          audit log + calls the route files in order
        →  src/server/routes/<area>.ts   which URL + method → which service function
        →  src/server/services/<area>.ts business logic and database (Prisma)
```

- **`src/server/routes/`** — one file per area (`auth`, `courses`, `payments`, `books`, `exam-prep`, …).
  Each file checks its routes in order and returns the first match. **Order matters**: the files run in the
  order listed in `router.ts`, and inside a file a specific path (`staff/exam-preps/pending-count`) must stay
  above the general pattern it also matches (`staff/exam-preps/<id>`).
- **`src/server/routes/context.ts`** — what a route gets (`req`, `method`, `path`, `v1`, `url`, `meta`) and the
  shared helpers `readJson`, `pageParams`.
- **`src/server/rate-limit.ts`** (C1) — `await rateLimit(key, max, windowMs)`: the shared rate limiter, counted in
  the `rate_limits` table so it holds across instances and restarts; 429 with `Retry-After` when over.
  `{ amount }` makes one hit count more than 1 (C4: read-aloud characters). It fails open on a database error.
- **AI limits** (C4, `src/server/services/ai-study.ts`), per user per hour in `rate_limits`: "Ask AI" 40, course
  quiz "Write with AI" 60, read-aloud 20,000 characters (each piece costs at least 50, at most 700 per request).
  Read-aloud takes `page` and speaks only text whose letters and digits appear on that page (else 422). AI
  question writing from a book (exam prep sections, course quizzes) needs the book's owner or `catalog` (D6).
  AI and voice provider errors are logged; the client gets a fixed message (I5).
- **Coupons** (F6 + C5, `src/server/services/coupons.ts`): a pending order that carries a coupon and is younger
  than 15 minutes reserves a use. Any code that writes an order with a coupon calls `coupons.holdIn(tx, ids)`
  in that transaction (locks the coupon row, refuses over uses + reservations); the use is counted with
  `countUseIn` (over a full limit at settle: still counted, audit row `coupons/<id>/over-limit`). Coupon
  preview: 20 per user per hour, one count for course and book previews and `cart/quote` with a code (paying
  is not counted); unknown, expired, not-yet-started and full coupons all answer "this coupon cannot be used".
- **`src/server/login-lockout.ts`** (C2) — password sign-in lock-out per identifier (lower-cased e-mail or
  username, known or not): 10 failures in a 15-minute window lock it until the window ends (429, even with the
  right password); one alert e-mail to the owner per lock; a password reset ends it. Sign-in is also limited to
  60 / 15 min per IP, sign-up to 10 / hour per IP, refresh to 300 / 15 min per IP and 30 / 15 min per user.
- **`src/server/code-send-limits.ts`** (C3) — `await limitCodeSend(path, { email } | { phone })` before any code
  is sent: 3 per hour and 10 per UTC day per send path and normalised destination (lower-cased e-mail, E.164
  phone), whatever account or IP asks; 429 with `Retry-After` when over. `release()` takes a send back when no
  code went out. Forgot-password and login-code count before the account lookup and never take a send back, so
  the limit says nothing about which accounts exist. Use it for every new way of sending a code.
- **`src/server/turnstile.ts`** (C3) — `await requireTurnstile(token, ip)` before an account is made: asks
  Cloudflare Turnstile about the widget's one-time token; 400 `bot_check_failed` when it is missing or rejected,
  503 `bot_check_unavailable` when Cloudflare cannot be asked. Skipped (one startup warning) unless both
  `TURNSTILE_SECRET_KEY` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` are set. Forms use `useTurnstile()` +
  `<TurnstileWidget>` from `src/components/auth/turnstile-widget.tsx`.
- **`src/server/validation/`** — zod checks for request bodies (`parseBody(schema, body)` → 400 with the field
  name). Used today by sign-up / sign-in and the payment routes.
- **`src/server/services/`** — the business rules. Routes stay thin; put logic here.
- **`prisma/`** — the schema and the Prisma Migrate history (`prisma/migrations/`, applied with `prisma migrate deploy`
  before a deploy). `prisma/app-sql/A*.sql` is the retired, hand-applied history from before H1.

### Adding an API route

1. Write the function in the right `src/server/services/<area>.ts`.
2. Add an `if (v1 === "…" && method === "…") { … }` block to `src/server/routes/<area>.ts`, above any general
   pattern in that file that would also match it.
3. Check the body with a schema from `src/server/validation/` when the route takes JSON.

## Brand colours

Only the two logo colours (no gradients). Use the Tailwind names, not hex codes:

| Name | Colour | Use |
|---|---|---|
| `brand-navy` | `#0B1F3A` | main dark colour, headings, navy surfaces |
| `brand-navy-soft` | `#123252` | hover / raised navy |
| `brand-navy-deep`, `brand-navy-ink` | `#061528`, `#030A14` | dark-mode surfaces |
| `brand-orange` | `#E84A27` | buttons and calls to action |
| `brand-orange-hover` | `#D03F1F` | button hover |
| `brand-orange-bright`, `brand-orange-light` | `#FF6B45`, `#FF8A66` | orange on navy / in dark mode |

Status colours (`success`, `warning`, `destructive`) are only for states such as paid / pending / failed.

## Checks

- `npx tsc --noEmit -p tsconfig.json` — types
- `npm run lint` — ESLint (`eslint.config.mjs`); builds skip lint
- `npm run build` — production build
