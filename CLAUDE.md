# easyQ: rules for every Claude Code session

Read this file and `PROGRESS.md` before writing code. The build plan (`easyQ build plan.pdf`) is the source of truth for scope; each session delivers exactly its row of the plan.

## The six ground rules

1. **Free tiers only:** Vercel Hobby, Supabase free, GitHub Actions, Web Push. No WhatsApp or SMS.
2. **Business logic never lives in Next.js files.** Route handlers only read the request, call a service from `packages/core` and return the result. That is what lets NestJS reuse the same logic.
3. **The frontend only talks to the backend through one API client** built from the shared contract, with its address in `NEXT_PUBLIC_API_URL`. It never queries the database for business data.
4. **One contract for both backends:** request and response shapes live in `packages/contracts` (zod) and every route is versioned under `/api/v1`.
5. **Database access only through repositories** (Prisma) in `packages/db`. Services depend on repository interfaces, not on Prisma or Supabase directly.
6. **Scheduled jobs live in the database** (Supabase pg_cron), so they keep working whichever backend runs.

No SMS or WhatsApp copy anywhere, even where a design frame shows it: customers are updated by their live ticket page and web push.

Never put logic in route handlers. A rule a screen needs goes into `packages/core` with a unit test, never inside a component or handler.

## Layout

```
apps/web/              Next.js 16 app: pages, components, thin /api/v1 route handlers
  app/api/v1/…         one file per endpoint, each `route(endpoints.x, ({ services, input }) => …)`
  app/v/[slug]         customer venue page (service picker); /queue/[slug] join; /ticket/[token] every ticket state
  app/counter, app/dashboard  staff screens: /counter (Counter frames); /dashboard (Queues + Counters),
                       /dashboard/{overview,staff,settings,billing,printables} (Admin frames, Printables)
  app/setup            setup flow (Onboarding frames, steps 1–5)
  app/display/[businessId]  TV display (?key= display key)
  app/{pricing,use-cases,contact,privacy,terms}  marketing pages (SiteNav/Footer frames)
  components/admin/    admin kit (Pill, Panel, PageTitle), counters section
  components/setup/    setup flow; components/marketing/ pricing, contact form, legal layout
  components/recruiter/  recruiter mode: R-01 ticket on the landing hero (RecruiterTicket), portal transition,
                       backstage/ page for app/recruiter (journey.ts = pure rail maths; keyframes in recruiter.module.css)
  components/customer/ customer screens built from the Flow 1–8 and States frames
  components/counter/  counter panels, Up next, transfer dialog, keyboard shortcuts, queue open/close switch
  hooks/use-ticket-live.ts  live ticket state: realtime signal on queue:<id> → re-fetch, 30 s fallback poll (5 s without realtime)
  hooks/use-staff-live.ts   live queues + counters for staff screens (signal on business:<id>, members only)
  hooks/use-live.ts    generic live hook every other page uses (optional `topics`); hooks/use-signals.ts debounced signals + poll rate
  hooks/use-turn-alerts.ts  in-page alerts on "almost"/"your turn": chime, vibration, flashing tab title (rule: core turnAlert)
  hooks/use-qr.ts      QR images
  lib/realtime.ts      Supabase Realtime private channels carrying an empty "changed" message (never data)
  lib/push.ts          service worker registration, permission, push subscription → api.public.subscribePush
  components/customer/turn-alerts.tsx  "Alert me when it's my turn" card + iPhone "Add to Home Screen" guide
  public/sw.js         service worker: shows push alerts, opens the ticket on tap
  app/manifest.ts, app/icon.tsx (lib/app-icon.tsx), app/apple-icon.tsx   installable app (iOS needs it for push)
  lib/poster.ts        QR + A4 poster PNG rendering; lib/chime.ts chimes (counter check-in, turn alerts; unlocked by a tap)
  lib/api-client.ts    the ONLY place the frontend calls fetch; one typed function per endpoint; sends the Bearer token
  lib/supabase.ts      browser Supabase client, for sign-in/out and content-free realtime signals ONLY (never data); lib/auth-routing.ts home per role, ?next= check
  components/auth/     AuthProvider/useAuth (session + /v1/me), RequireAuth guard, AccountMenu, Google button,
                       demo.tsx ("Try the demo" button, login-page demo accounts, demo banner on staff screens)
  app/login, app/auth/callback, app/reset-password, app/invite/[token]   sign-in pages; /setup step 1 is sign-up
  lib/env.ts           browser-safe env (NEXT_PUBLIC_API_URL)
  lib/server/          server-only: env, services container (createServices, push sender), http `route()` helper, rate limit
  app/api/v1/internal/jobs/tick   minute job (pg_cron → pg_net, `x-job-secret`); not in the API client
  tests/               handler tests (call the real route files)
apps/api/              NestJS, added after session 9
packages/auth/         Supabase access-token verifier (jose, JWKS) + `bearerToken()`; demo sign-in (password grant,
                       publishable key) for "Try the demo" and the seed; shared with NestJS later
packages/push/         web-push (VAPID) implementation of core's PushSender port; shared with NestJS later
packages/contracts/    zod schemas, error shape, `endpoints` list (method, path, access, params/query/body/response)
packages/core/         services (Account, Queue, Ticket, Counter, Business, Staff, Onboarding, Insights, Display, Contact, System,
                       Notification — turn alerts, Job — the minute tick, Demo — demo sessions, guards and the
                       minute-by-minute simulation), repository interfaces (ports.ts, incl. PushSender, DemoSignIn),
                       AppError, Actor, logger, in-memory repositories (also the test fakes),
                       rules/ (pure functions: customer.ts — ticket stage, wait estimate, hold expiry, opening hours;
                       staff.ts — next to call, move back, average wait; insights.ts — ranges, totals, load;
                       demo.ts — the demo's traffic model, shared by the history seed and the live simulation)
packages/db/           Prisma: prisma/schema.prisma, prisma/migrations (SQL, incl. ticket_events trigger + RLS; session 7:
                       broadcast triggers, realtime.messages policies, easyq.tick()/easyq.nightly() + pg_cron schedules;
                       session 8: demo_baselines, easyq.save_demo_baseline/reset_demo/restore_demo_logins/refresh_daily_stats),
                       scripts/setup-jobs.ts (`pnpm db:jobs:setup`: tick URL + secret into Supabase Vault),
                       src/prisma/ (client over pg adapter, repositories for every port), seed/demo.ts (City Clinic +
                       buildDemoHistory, works on any repos), seed/demo-run.ts (`pnpm db:seed:demo`), seed/fixture.ts
                       (the tests' small business), test/db/ (Postgres-only tests; also runs core's service tests on Postgres)
tests/                 HTTP suites (session 9), shared with NestJS later: contract/contract.test.ts (every v1 endpoint over
                       HTTP, replies parsed with the contract; a coverage test fails on an endpoint with no case),
                       contract/smoke.test.ts (read-only, safe on production), e2e/*.spec.ts (Playwright: phone + staff
                       browsers), support/ (env, test accounts, typed HTTP caller, serve.ts: fresh local DB + `next start`)
.github/workflows/     ci.yml (check: typecheck/test/build; e2e: contract + Playwright), keep-alive.yml (health every 3 days)
docs/screenshots/      README images (`SCREENSHOTS=1 API_URL=… pnpm --filter @easyq/tests e2e`)
claude-design/easyQ Landing Page-project/*.dc.html   the design frames (serve the folder over HTTP to view)
claude-design/recruiter-mode/   recruiter mode boards: ticket + transition, ticket states, backstage page
```

Rules that follow from the layout:
- `packages/core` imports nothing from Next, React, Prisma or Supabase.
- Services return contract shapes (via `mappers.ts`) and throw `AppError(code, message)`. The `route()` helper turns errors into `{ error: { code, message } }` with the status from `errorStatus`.
- Auth: the browser signs in with Supabase and the API client sends `Authorization: Bearer <access token>`. `route()` verifies it (`authenticate()` → `packages/auth` verifier → `AccountService.resolve`) before parsing input: no/bad token → 401 on `user`/`staff`/`owner` endpoints; no business → 403 on `staff`/`owner`. Never read auth from cookies.
- Owner/staff service methods take an `Actor` (auth user id, business id, role) first and check business and role themselves; `user` endpoints take an `Identity`. Membership = the `staff` row with that `user_id` (one business per account).
- Every new signed-in endpoint is covered automatically by `apps/web/tests/authorization.test.ts` (401 matrix, owner B → 403 on owner A's ids); give it a valid body there.
- The customer screen comes from `PublicTicket.stage`, computed in core (`ticketStage`); pages switch on it and never re-derive it.
- Position is computed (`listWaiting` order: `joinedAt`, then number), never stored. Move back and transfer change `joinedAt`/`queueId`, never a stored position. Ticket numbers are per queue per service day in the business time zone. Display numbers look like `A-07`.
- A new endpoint means: a schema and an `endpoints` entry in contracts, a service method with tests in core, a ≤15-line handler, and an `api.*` function.
- Endpoints in the contract without a handler return 501 through `app/api/v1/[...rest]`.
- Access `internal` = scheduled jobs: `route()` requires `x-job-secret` = `JOB_SECRET` (else 401), and the API client refuses to call it.
- Live updates carry no data: database triggers send an empty `changed` broadcast on `queue:<id>` and `business:<id>`; pages re-fetch through the API client. Anything that changes a queue gets this for free.
- Anything in `TicketService` that moves a queue calls `notifications.queueChanged` (alerts are sent once per ticket via an atomic claim, and never fail the action).
- Supabase-only SQL (Realtime, pg_cron, pg_net, Vault, `auth.uid()`) is guarded in migrations so they still apply to plain Postgres (local, CI).
- The store is chosen in one line in `apps/web/lib/server/services.ts`: Prisma when `DATABASE_URL` is set (required in production), otherwise the in-memory repositories seeded with the demo.
- A new repository method goes in `ports.ts`, the in-memory repo and the Prisma repo; core's tests then cover both (they run on Postgres from `packages/db` when `TEST_DATABASE_URL` is set). Tests must only use the port, never in-memory internals.
- Concurrency lives in the repositories: `nextNumber` is one atomic upsert on `queue_day_counters`; `claimNext` uses `FOR UPDATE SKIP LOCKED`.
- Schema changes: edit `schema.prisma`, run `pnpm db:migrate` (local DB), commit the migration, then `pnpm db:deploy` for Supabase. Every new table gets `ENABLE ROW LEVEL SECURITY` in its migration.
- The demo (City Clinic, `is_demo`) is the only demo business. Anything destructive or outward (delete a queue or counter, invite, remove or re-role staff, rename the business, re-run setup) calls `assertNotDemo` and throws `DEMO_LOCKED` (403). Everything else is allowed and `easyq.nightly()` puts it back from `demo_baselines`.
- The simulation only moves customers whose names come from `rules/demo.ts` (`isSimulatedName`) and only on counters no signed-in staff member owns. Visitors' tickets follow the normal rules (hold time, check-in).
- Demo sessions are minted server-side (`POST /v1/public/demo/session`); demo sign-out uses `scope: "local"` because every visitor shares the login. `easyq.restore_demo_logins()` (every 5 min) undoes password/email changes to the demo logins.
- A change to the demo's structure goes in `seed/demo.ts`; then run `pnpm db:seed:demo` (it rebuilds the history and re-saves the baseline).
- A new endpoint also needs a case in `tests/contract/contract.test.ts` (its coverage test fails otherwise).
- `GET /v1/health` touches the database (`SystemRepository.ping`); the GitHub keep-alive relies on that to keep Supabase awake.
- The HTTP suites never run against Supabase's database: they start `next start` on `E2E_DATABASE_URL` (local, emptied each run) and sign in three fixed test accounts (`*@e2e.easyq.app`, password `E2E_PASSWORD`) on the real Supabase Auth. Realtime can't fire there, so specs dispatch `online` to make pages re-fetch.
- `AGENTS.md` in `apps/web`: this Next.js version differs from older ones. Read `apps/web/node_modules/next/dist/docs/` before using a Next API.

## Design tokens (apps/web/tailwind.config.ts)

- Font: Urbanist (`--font-urbanist`).
- Type scale: `text-display` 5rem/500, `h1` 3rem/400, `h2` 2rem/500, `h3` 1.375rem/600, `body-lg` 1.125rem, `body` 1rem, `label` 0.875rem/600, `caption` 0.8125rem.
- Colours:
  - ink `#0B0D12`, graphite `#1E2026`, slate `#4A4F5A`, mist `#E4E4E4`, surface `#F2F2F2`
  - lime `#CDF83C` (brand accent, "your turn"), indigo `#3D4BC4` / indigo-100 `#DADDF7`
  - success `#E6F7B8`, warning `#FFF1C7` ("almost"), error `#FBE1DE`
- Radius: chip 8px, field 14px, card 22px, panel 28px, bento 32px, hero 40px.
- Shared UI lives in `apps/web/components/ui` (StatusPill, TicketCard, QueueProgress, InfoBanner, StatCard, Button variants `primary`, `secondaryPill`, `tertiary`).
- Build every screen from its design frame (Ticket, YourTurn, Missed, Counter*, Onboarding*, Admin*, Display, Pricing…) in `claude-design/easyQ Landing Page-project/`.

## Commands (run from the repo root)

```
pnpm install
pnpm dev          # Next.js on http://localhost:3000
pnpm test         # vitest in every package
pnpm typecheck
pnpm build
DIRECT_URL=postgresql://localhost:5432/easyq_dev pnpm db:migrate   # new migration, on a LOCAL db (shell env beats .env.local)
pnpm db:deploy    # apply committed migrations (Supabase)
pnpm db:seed:demo # replace the demo with City Clinic + 2 months of history, demo logins, baseline (~20 s; `db:seed` is the same)
JOB_TICK_URL=https://<app>/api/v1/internal/jobs/tick pnpm db:jobs:setup   # once per env: Vault secrets for the minute job
pnpm build && pnpm test:contract   # every v1 endpoint over HTTP on a local server (or API_URL=… for another backend)
pnpm build && pnpm test:e2e        # Playwright (first time: pnpm --filter @easyq/tests exec playwright install chromium)
API_URL=https://easyq.rohittech.in/api pnpm test:smoke   # read-only checks on production
```

Env: copy `apps/web/.env.example` to `apps/web/.env.local`. `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for sign-in (the API verifies tokens with the same URL). `DATABASE_URL` (Supabase transaction pooler, port 6543, `?pgbouncer=true`) for the app and `DIRECT_URL` (session pooler, port 5432) for migrations and the seed; Prisma reads that file too. Without `DATABASE_URL` the app runs in memory. `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` turn on web push; `JOB_SECRET` guards the minute job. `DEMO_OWNER_PASSWORD` / `DEMO_STAFF_PASSWORD` turn on "Try the demo" (the seed and the app use them). For the Postgres tests set `TEST_DATABASE_URL` to a local database (e.g. `postgresql://localhost:5432/easyq_test`); never Supabase, the tests empty every table. CI runs them on a Postgres 15 service container. The HTTP suites read `E2E_PASSWORD` from `tests/.env.local` (gitignored) and `E2E_DATABASE_URL` (default `postgresql://<you>@localhost:5432/easyq_e2e`); CI needs the secret `E2E_PASSWORD` and the variables `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Production is https://easyq.rohittech.in (also easyq-psi.vercel.app); Vercel's root directory is `apps/web`.

## Session workflow

Opening prompt for each new session:
> Read CLAUDE.md and PROGRESS.md first. This is session [N]: [goal from the session plan]. Follow the ground rules in CLAUDE.md, especially: no business logic in Next.js route handlers, all data through packages/core services and the API client. Before writing code, list the files you will change. When done, run the tests, commit, and add a session entry to PROGRESS.md.

Closing checklist:
- [ ] Tests pass and the app runs
- [ ] Work committed with a clear message
- [ ] `PROGRESS.md` updated with the next session's goal
