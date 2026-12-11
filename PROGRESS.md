# easyQ progress log

One entry per Claude Code session. The newest is at the bottom.

---

## Session 1: monorepo, config and the API contract (2026-12-08)

Branch: `session-01-foundations`

### Built
- **Monorepo** with pnpm and Turborepo: the Next app moved to `apps/web`, plus `packages/contracts`, `packages/core` and `packages/db`.
- **Root config:** `turbo.json`, `tsconfig.base.json`, CI in `.github/workflows/ci.yml` (install → typecheck → test → build).
- **`@easyq/contracts`:**
  - Zod schemas for every v1 endpoint in the plan's table, 32 in all, under Customer, Queues, Tickets, Business (including counters and staff CRUD), Insights and System.
  - The error shape `{ error: { code, message } }` and the `errorStatus` map.
  - The `endpoints` list, plus `buildPath` and `matchPath` helpers.
- **`@easyq/core`:**
  - `QueueService` (list, create, remove, getPublic), `TicketService` (join, getByToken, leave, markServed, remove) and `SystemService` (health).
  - Repository interfaces, `AppError`, `Actor`, a structured logger, `Clock` and `IdGenerator` ports, and in-memory repositories.
  - `createServices()`.
- **`@easyq/db`:** re-exports the in-memory repositories and `seedInMemoryDemo()`. The seed recreates the two old demo queues; their old ids are now slugs, so `/queue/demo-queue-123` still works.
- **`apps/web`:**
  - Typed env loader (`lib/env.ts`, `lib/server/env.ts`) and `.env.example`.
  - Services container cached on `globalThis`.
  - The `route()` helper: validates input, validates the response, maps errors, and rate-limits public endpoints.
  - 9 thin `/api/v1` handler files covering 10 endpoints, all 10 lines or fewer, plus a catch-all that returns 501 for contract endpoints not built yet and 404 for unknown paths.
  - `lib/api-client.ts` with one function per endpoint.
  - Dashboard and customer page switched to the API client. The old `app/api/queue/*` routes and `lib/queue-store.ts` were deleted, along with all debug `console.log` lines.
- **Tests:** 31 Vitest tests in total.
  - contracts: 5
  - core services: 20
  - db seed: 1
  - web handlers: 5, which run the real route files

### Decisions
- **Data model:** business → queues → tickets.
  - A ticket has a secret `token`, which is the customer's handle, and a daily `number`.
  - Display numbers look like `A-07`, using the queue `prefix` (A, B, C…).
  - Position is computed from waiting tickets ordered by `joinedAt`, never stored.
- **Where the in-memory repositories live:** in `packages/core/src/memory`, not in `packages/db`. Core's tests need them, and `db → core` plus `core → db` would be a dependency cycle, which Turborepo rejects. `packages/db` re-exports them and will hold the Prisma ones.
- **Folder names vs. contract params:** `/v1/public/queues/:slug` and `/v1/public/queues/:id/tickets` share one folder, `[key]`, because Next forbids two different dynamic names at the same level. Handlers get their params from the contract path (`matchPath`), not from the folder name.
- **`NEXT_PUBLIC_API_URL`:** defaults to `/api`, and the client calls `${NEXT_PUBLIC_API_URL}/v1/...`.
- **Actor and permissions:** `getActor()` returns the demo owner until session 6. Services already check that the business matches and that owner-only actions come from an owner.
- **"All done" on the your-turn screen:** only forgets the ticket locally; staff close it. "Leave queue" calls the leave endpoint, whereas before it only cleared localStorage.
- **Public endpoints never return other customers' names.**
- **Build strictness:** `next.config.mjs` no longer ignores TypeScript errors (the build type-checks), and the `eslint` key was removed because Next 16 has no such option.
- **Pre-existing work:** the uncommitted work that was already there (home, about, 404, login, the redesigned dashboard and customer page) was committed first as a baseline on this branch.

### Known issues / notes
- Data lives in memory: a server restart resets it, and each serverless instance has its own copy. Session 5 fixes this.
- The rate limiter is in-memory and per instance.
- 22 contract endpoints return 501 until sessions 2 to 4 build them. Session 7 adds `/v1/internal/jobs/tick`, which stays out of the public client.

### Next session
**Session 2: customer pages.** Build every customer frame from the design canvas (Flow 1 to 8, States) against the API client:
- venue page with service picker, and the join form
- ticket states: waiting, almost, your turn (lime with countdown), checked in, missed with rejoin, served with feedback
- leave, plus the closed, full and ticket-ended screens
- a `useTicketLive(token)` polling hook

Implement the needed `check-in`, `rejoin` and `feedback` endpoints in core first, with tests.

---

## Session 2: customer pages (2026-12-08)

Branch: `session-02-customer-pages`

### Built
- **Customer routes**, each built from its design frame:
  - `/v/[slug]`: venue page with service picker (Flow 1, Scan)
  - `/queue/[slug]`: join form (Flow 2), plus the queue-closed and queue-full screens (States). A browser that still holds an open ticket for the queue is sent straight to it.
  - `/ticket/[token]`: one page that shows the screen for the ticket's stage: waiting (Flow 3), almost (Flow 4), your turn in full lime with the hold countdown (Flow 5), checked in (Flow 6), missed with rejoin (Flow 7), served with feedback (Flow 8), then thank-you, left/ended, not found and offline (States).
- **`useTicketLive(token)`** (`apps/web/hooks/use-ticket-live.ts`): polls every 5 s while the tab is visible, re-fetches on focus and when back online, stops once the ticket is settled, and reports `loading | live | offline | not_found`. Session 7 replaces its insides only.
- **New endpoints**, each with a handler of 7 lines or fewer and an `api.*` function:
  - `GET /v1/public/venues/:slug`, a new contract entry the service picker needs
  - `POST …/tickets/:token/check-in`
  - `POST …/tickets/:token/rejoin`
  - `POST …/tickets/:token/feedback`
- **Contract:**
  - `PublicTicket` gains `stage`, `businessName`, `venueSlug`, `nowServing`, `estimatedWaitMinutes`, `rejoinWaitMinutes`, `almostTurnPosition`, `holdExpiresAt`, `checkedInAt`, `replacedByToken` and `feedbackGiven`.
  - `PublicQueue` gains `venueSlug`, `estimatedWaitMinutes` and `opensAt`.
  - New: `PublicVenue`, `TicketStage` and `FEEDBACK_TAGS`.
- **Core:**
  - `rules/customer.ts`: `ticketStage`, `canRejoin`, `holdExpiresAt`, `averageServiceMinutes`, `estimateWaitMinutes`, `nextOpening` and `latestCalled` (moved here from QueueService).
  - `TicketService.checkIn`, `rejoin` and `sendFeedback`. Join and rejoin share one `issue()` that checks closed, full and duplicate name.
  - `QueueService.getVenue`.
  - `services/snapshot.ts` loads a queue's waiting line and today's tickets once for every public view.
  - Ports: tickets gain `checkedInAt` and `replacedById`; `BusinessRepository.findBySlug`; a new `FeedbackRepository`.
- **Demo seed:** a third demo service, "Lab tests" (prefix C), holds tickets with fixed tokens in each after-the-call state. Open `/ticket/demo-your-turn`, `/ticket/demo-checked-in`, `/ticket/demo-missed` or `/ticket/demo-served`. The venue page is `/v/easyq-demo`.
- **Tests:** 55 in total (previously 31).
  - core: 41
  - web handlers: 7
  - contracts: 5
  - db: 2

### Decisions
- **Stage is computed in core, not in pages.** Almost means waiting at or before `settings.almostTurnPosition` (default 2). Called counts as your turn until check-in.
- **Check-in** sets `checkedInAt` and leaves the status at `called`. Staff still close the ticket. Checking in twice is harmless.
- **Rejoin** issues a new ticket at the back of the queue under the same name and links the old ticket to it with `replacedById`. Opening the old link redirects to the new ticket. A ticket can be rejoined once, and only from `missed` or `no_show`; the closed and full rules still apply.
- **Feedback:** one per served ticket, stored in its own repository so the session 4 analytics can read it.
- **Wait estimate:** people ahead × the average call-to-served time of today's last 10 services, falling back to 5 min, and never under 1 min per person.
- **"All done"** on the checked-in screen no longer forgets the ticket. It shows a note, and once staff mark the ticket served the same page turns into the feedback form.
- **"Share"** shares the join link, never the ticket link, because the token is the customer's secret.
- **Removed from the frames** because of the free-tier rule (no SMS or WhatsApp): the phone and WhatsApp fields, and the "we'll text you" copy, which now says the page updates live.
- **Ticket tokens:** `localStorage` still maps each queue slug to its ticket token (same key as before), so rescanning a poster finds your ticket.

### Known issues / notes
- **Not reachable from the UI yet:**
  - Nothing calls a ticket yet (call-next comes in session 3), so your turn, checked in, missed and served only show up through the demo tokens or the tests.
  - Nothing moves a called ticket to `missed` when the hold runs out. That is session 7's cron job; until then the countdown stops at 0:00 with a "check in now" note.
- **Not built yet:**
  - "Move back 3 places" on the almost screen needs session 3's move-back rule and a public endpoint.
  - "Go to Counter 2" says "Go to the counter" until counters exist (session 3); `PublicTicket` will need a `counterName` then.
  - The closed screen's "Remind me at 9:00" needs web push (session 7). It shows "Check again" and "See other services" for now.
- **Can't be shown live:** the closed and full screens are covered by core tests, but `PATCH /v1/queues/:id` (open/close) is still 501, so they can't be toggled in the running app until session 3.
- **Demo data:** the demo tickets live in memory, so `demo-missed` can only be rejoined once per server start and `demo-served` only rated once.

### Next session
**Session 3: counter and dashboard.** Build `/counter` from the Counter frames:
- Ready and Serving states
- Done and call next, call again, no-show, transfer and pause
- an Up next list and keyboard shortcuts

Dashboard upgrades: an open/close switch per queue, ticket numbers, and call next instead of serving by picking.

Core rules with tests: daily ticket numbers, call next, no-show, transfer, move back and max queue size.

Also wire into the customer side:
- `counterName` on `PublicTicket`
- a public move-back endpoint for the almost screen

---

## Session 3: counter and dashboard (2026-12-08)

Branch: `session-03-counter-dashboard`

### Built
- **`/counter`** (`components/counter/*`), built from the Counter frames (Serving, Paused, Transfer and Tablet are states of the same screen):
  - **Ready:** "Counter N is free", lime "Call next · A-29".
  - **Serving:** graphite panel with the lime number; the status pill reads "Called · waiting to check in", "Called again" or "Checked in"; "Called m:ss ago"; Name / Joined / Waited.
  - **Buttons:** "Done, call A-30" (served, then calls the next person), "Call again", "Transfer", "No-show".
  - **Paused:** "Resume counter".
  - **Header:** a counter picker (remembered in localStorage) with a status dot, a service picker when the counter serves more than one queue, and "Pause counter" / "Resume".
  - **Stats:** Waiting now, Average wait, Served by you today.
  - **Up next** aside with a search box.
  - **Transfer dialog:** other free counters on the same service, plus the other services.
  - **Keyboard:** `Space` call next / done and call next, `A` call again, `N` no-show, `T` transfer, `P` pause, `/` search, `?` the shortcut list.
- **Dashboard:**
  - An open/closed switch per queue (`components/counter/queue-switch.tsx`, from the AdminQueues frame).
  - A Counters column, the letter chips, and "Open queues" now counts only open ones.
  - "Avg wait" comes from core.
  - The serve-by-picking "Serve" button is gone. Instead, "Call next · A-31" and a Now serving list with Done / No-show and the counter name.
  - It polls through the new `useStaffLive()`.
- **`useStaffLive()`** (`hooks/use-staff-live.ts`): queues and counters every 5 s while visible, used by both staff screens. Session 7 replaces its insides.
- **Customer side:**
  - "Go to Counter 2" on the your-turn and checked-in screens (`PublicTicket.counterName`).
  - "Need more time? Move back 3 places" on the almost screen, with a confirm.
- **New handlers** (all ≤ 5 lines):
  - `PATCH /v1/queues/:id`
  - `POST /v1/queues/:id/call-next`
  - `POST /v1/tickets/:id/no-show`, `/call-again`, `/transfer`
  - `GET /v1/counters`, `PATCH /v1/counters/:id`
  - new contract entry `POST /v1/public/tickets/:token/move-back` (+ `api.public.moveBack`)
- **Core:**
  - `TicketService.callNext`, `callAgain`, `markNoShow`, `transfer`, `moveBack`
  - `QueueService.update`
  - new `CounterService` (list, update)
  - `CounterRepository` port + in-memory version
  - `rules/staff.ts`: `nextToCall`, `moveBackJoinedAt`, `canMoveBack`, `averageWaitMinutes`
- **Contract:**
  - `Counter.isPaused`; `Ticket.checkedInAt`; `QueueWithTickets.averageWaitMinutes`
  - `PublicTicket.counterName`, `canMoveBack`, `moveBackPlaces`
  - `Settings.moveBackPlaces` (default 3)
  - `TransferBody` is `{ counterId }` or `{ queueId }` (exactly one)
  - `listCounters` and `updateCounter` are now `staff` access
- **Seed:** Counter 1 (Customer Service and Appointments), Counter 2 (Customer Service), Counter 3 (Lab tests). The demo your-turn and checked-in tickets are at Counter 3.
- **Tests:** 87 in total (previously 55).
  - core: 70
  - web handlers: 9
  - contracts: 5
  - db: 3

### Decisions
- **Call next** takes the head of the waiting line. With a counter, the counter must be active, not paused, and serve that queue (otherwise 409). An empty line returns `{ ticket: null }`.
- **Call again** resets `calledAt`, so the customer's hold countdown starts over. "Called again" on the counter is a screen-only label.
- **No-show** works on called or serving tickets. The customer gets the existing missed screen and can rejoin.
- **Transfer:**
  - To a counter: only for a called ticket; it stays called and the counter name changes.
  - To another queue: the ticket goes back to waiting with that queue's next daily number (A-04 → B-03), keeps its `joinedAt` so it "keeps their place", and keeps its token so the customer's page follows.
- **Move back:** once per ticket, only with someone behind. It rewrites `joinedAt` to land N places back (or last), and position stays computed. `TicketRecord.movedBackAt` records it.
- **After Done, No-show or Transfer,** /counter calls the next person straight away, as in the frame. A paused counter finishes its current customer but calls nobody new.
- **Pause** blocks call-next and transfers to that counter. It does not reassign anyone, because nobody is auto-assigned yet.
- **Permissions:** staff may open/close queues and pause counters. Renaming or resizing a queue, and editing a counter's name, queues or active flag, are owner-only, enforced in the services.
- **Counter header:** shows the counter name over the service name instead of the business name, because `GET /v1/business` is still 501 (owner-only, session 4).

### Known issues / notes
- No counter CRUD UI yet: counters come from the seed. Create and delete stay 501 until the session 4 setup flow.
- Nothing moves an expired hold to `missed` yet (session 7 cron). Staff use No-show.
- Without auth every caller is the demo owner, so "Served by you today" means "served at this counter today".
- A queue's tickets list is today's only. A ticket transferred keeps its original service day.

### Next session
**Session 4: setup, settings, insights and marketing pages.**
- Setup flow: business, first queue, counters (wire `createCounter`/`deleteCounter`), invite team, then "you're live" with the join link and a QR poster download.
- Settings: hold time, almost-your-turn position, move-back places, max size, opening hours, welcome message (`GET /v1/business`, `PATCH /v1/business/settings`).
- Analytics overview (served, average wait, no-shows, customers per hour, live counters) and the TV display page.
- Pricing (fix the header link), Use cases, Contact form, Privacy and Terms.

---

## Session 4: setup, settings, insights and marketing pages (2026-12-08)

Branch: `session-04-setup-settings-insights`. It branched from `session-03-counter-dashboard` because PR #5 was not merged yet.

### Built
- **`/setup`** (Onboarding frames, steps 1–5):
  - Step 1, account: shown as already done for the demo owner.
  - Step 2, business: name, type pills, address, opening-hours preset.
  - Step 3, services and counters: each service has a letter and "~N min each"; each counter has letter toggles for the services it serves.
  - Step 4, invite team: email plus role.
  - Steps 2–4 are checked against `OnboardingBody` and sent together when you press "Send invites".
  - Step 5, "You're live": the lime poster with a real QR code, Download poster (a 1240×1754 PNG drawn on a canvas, `lib/poster.ts`), Table stand and Copy link.
- **Dashboard tabs** (the `AppHeader` tabs now route, and the header shows the real business name):
  - **Overview:**
    - Range: Today / Week / Month.
    - KPI cards for served, average wait, no-shows and waiting now, each with a comparison to the previous period.
    - Customers per hour.
    - Live now: counters and queues, with status pills.
    - Rating and its tags.
    - Wait time vs your target.
  - **Queues:** the Counters grid from the AdminQueues frame (status, staff member, services, what is being served now), plus add and delete counter.
  - **Staff:** the team table, with role and counter changes in place, an invite dialog, and remove with a confirm step.
  - **Settings:** editable versions of the frame's cards.
    - Queue rules: hold time, almost-your-turn position, move-back places, max size, target wait.
    - Notifications: web push alerts, counter sound.
    - Join page: business name, type and address, welcome message, the join link and the TV display link.
    - Opening hours: per-day toggle and times.
    - One Save / Discard.
  - **Billing:** "Free beta" plan, usage, and the plan cards. There are no payments.
- **`/dashboard/printables`:** wall poster, table stand, one counter sign per counter, and a window sticker. All use real QR codes. You can download the poster or print everything (print CSS, one item per page).
- **`/display/[businessId]?key=`** (TV): ticking clock; "Now serving" cards, where the newest call within the last minute is the lime "Just called" card; the next waiting tickets; a QR to join; average wait. It polls every 5 s. A wrong key shows "This display link is out of date". The demo link is `/display/demo-business?key=demo-display`.
- **Marketing** (built by a helper agent and reviewed in the browser):
  - `/pricing`: monthly/yearly toggle, 3 plans, FAQ accordion.
  - `/use-cases`.
  - `/contact`: a real form that posts to the new contact endpoint, with field errors and a thank-you state.
  - `/privacy` and `/terms`, sharing a sidebar layout.
  - Header and footer links fixed: Pricing now goes to `/pricing` instead of the footer, and Get started goes to `/setup`.
- **Counter screen:** a chime when the called customer checks in, if "Sound on counter screen" is on (`lib/chime.ts`, Web Audio).
- **API handlers** (all thin):
  - `GET`/`PATCH /v1/business`, `PATCH /v1/business/settings`, `POST /v1/onboarding`
  - `POST /v1/counters`, `DELETE /v1/counters/:id`
  - staff list, invite, update, remove
  - `GET /v1/analytics/overview?range=`
  - `GET /v1/display/:businessId?key=`
  - new: `POST /v1/public/contact`
  - Only `…/push` still returns 501 (session 7).
- **Contract changes:**
  - `Business.kind` and `address`; `Queue.serviceMinutes`.
  - Settings gain `targetWaitMinutes`, `pushAlerts` and `counterSound`.
  - Role gains `manager`; `Staff.lastActiveAt`.
  - `GetBusinessResponse.displayKey`; new onboarding body.
  - Richer `AnalyticsOverview` (previous period, peak wait, rating, live counters and queues).
  - Richer `DisplayView`; `ContactBody`.
- **Core:**
  - Services: `BusinessService`, `StaffService`, `OnboardingService`, `InsightsService`, `DisplayService`, `ContactService`, plus counter create and remove.
  - Counter names must be unique within a business.
  - `rules/insights.ts`: range days, totals, per hour, peak wait, rating summary, queue load, counter status.
  - New ports, with in-memory versions: staff, contacts, business update, tickets by business and days, feedback since a date.
- **Seed:** the demo has an address, opening hours Mon–Sat 9–6, display key `demo-display`, a team of five (owner Neha Arora, Priya, Arjun the manager, Sara, and Vikram, who is invited), and per-service minutes.
- **Tests:** 108 in total (previously 87).
  - core: 89
  - web handlers: 11
  - contracts: 5
  - db: 3

### Decisions
- **No SMS or WhatsApp (rule 1):** the frames' SMS/WhatsApp copy in Pricing, Settings, Billing, Legal, Use cases and the table stand was rewritten to refer to the live ticket page and web push. The **Notifications** frame, a sheet of SMS/WhatsApp message copy, gets no page.
- **Onboarding** configures the signed-in owner's business. A new business gets a slug made from its name; the demo keeps `easyq-demo` so its posters keep working. Invites for emails already on the team are skipped, and new services get the next free ticket letters.
- **Setup step 1 (account)** is shown as done; real accounts arrive in session 6. Invites are recorded as "invited", and no email is sent until then.
- **`serviceMinutes` per service** is the wait-estimate fallback until a real average exists for the day (previously a fixed 5 min).
- **Overview:**
  - "Today" compares with the same weekday last week; Week and Month compare with the period before.
  - The average wait is measured from joining to being called.
  - The no-show rate is out of called tickets.
  - A queue is "Busy" when more than 3 people are waiting per open counter.
  - Owners and managers can read it.
- **The Counters grid** gets status and staff from the overview's `liveCounters`, so the UI derives nothing itself.
- **TV display:** guarded by a per-business key; it shows numbers, never names, and is not rate limited.
- **Counter sound:** staff can't read business settings until session 6, so the counter screen treats the sound as on if that read fails.
- **Billing:** read-only "Free beta"; no payment provider.

### Known issues / notes
- Running `/setup` on the demo adds services and counters to the demo; they live in memory until restart.
- `lastActiveAt` is only set by the seed. Session 6 sign-ins will keep it updated.
- The settings toggles store `pushAlerts`, but push itself is session 7.
- The display key can't be rotated from the UI yet.

### Next session
**Session 5: database.** Supabase + Prisma schema and migrations, matching every port in `packages/core/src/ports.ts`:
- businesses (with settings and display key)
- queues
- tickets
- counters
- staff
- feedback
- contacts

Prisma repositories replace the in-memory ones in `apps/web/lib/server/services.ts` (one line), and the demo seed moves to a Prisma seed script. Every existing service test keeps running on the in-memory fakes; add repository tests against a local database.

---

## Session 5: database (2026-12-08)

Branch: `session-05-database`

### Built
- **Prisma 7.10.1 in `packages/db`.** It uses the `prisma-client` generator, writing to `src/generated` (gitignored; generated on install), and runs over `@prisma/adapter-pg`.
  - `prisma.config.ts` reads `apps/web/.env.local`.
  - Migrations use `DIRECT_URL`, the Supabase session pooler on port 5432.
  - The app uses `DATABASE_URL`, the transaction pooler on port 6543 with `pgbouncer=true`.
- **Schema** (`prisma/schema.prisma`):
  - The plan's tables: `businesses` (with `is_demo` and `display_key`), `settings` (one row per business), `queues`, `counters` plus `counter_queues`, `staff`, `tickets`, `ticket_events`, `feedback`, `contacts`, `push_subscriptions` and `daily_stats`.
  - Plus `queue_day_counters`, which holds ticket numbering.
- **Migration `20261208180854_init`:** the generated SQL plus two hand-written parts.
  - A `tickets_record_event` trigger writes a `ticket_events` row when a ticket is created and when its status, queue, counter or call time changes.
  - Row Level Security is on for every table, with no policies.
- **Prisma repositories** (`src/prisma/repositories.ts`):
  - They implement every port in `ports.ts`, ordered the same way as the in-memory ones.
  - `nextNumber` is one atomic `INSERT … ON CONFLICT DO UPDATE … RETURNING` on `queue_day_counters`.
  - `claimNext` locks the head of the waiting line with `FOR UPDATE SKIP LOCKED` inside a transaction.
- **One-line switch** in `apps/web/lib/server/services.ts`:
  - With `DATABASE_URL` set, the app runs on Prisma; without it, on the in-memory repositories seeded with the demo.
  - `DATABASE_URL` is required in production: checked when the first request builds the services, so `next build` works without it.
- **Seed:**
  - `src/seed-memory.ts` moved to `seed/demo.ts` and was renamed `seedDemo`; it works on any repositories.
  - `pnpm db:seed` (`seed/run.ts`) is idempotent.
  - The Lab tests queue is now created before the counters, because Counter 3 serves it and the foreign key requires it.
- **Supabase:**
  - The migration is applied and the demo business is seeded: 3 queues, 3 counters, 5 staff and 9 tickets.
  - Checked that all 13 tables have RLS on, and that the publishable key's REST API returns `[]` for them.
  - Ran the app on the pooled URL: join, call next (counter 1), restart, and the ticket was still there.
- **Root scripts:** `pnpm db:migrate`, `db:deploy`, `db:seed` and `db:generate`.
- **CI:** a Postgres 15 service container with `TEST_DATABASE_URL`.
- **Tests:** 211 with `TEST_DATABASE_URL` set, 111 without it (previously 108).
  - core: 92 (3 new ones on `claimNext` and numbering)
  - db: 103, made up of:
    - 3 unit tests
    - core's 92 service and rule tests run again on Postgres
    - the seed test on Postgres
    - 5 Postgres-only tests: 20 concurrent `nextNumber` calls are unique; 7 concurrent `claimNext` calls for 5 people give 5 distinct people and 2 nulls; data survives a new client; the event trigger fires; the service day round-trips
  - web: 11
  - contracts: 5

### Decisions
- **New port method:** `TicketRepository.claimNext(queueId, patch)`, so the lock lives in the repository. `TicketService.callNext` uses it, and the rule `nextToCall` stays the in-memory definition of "head".
- **Numbering:**
  - `nextNumber` reserves numbers in both stores, so a number is never handed out twice, even after a delete.
  - It never goes below the highest number already in the table, so tickets written directly (seeds) are respected.
- **Ids are text,** not uuid: services generate them, the demo uses readable ids and tests use `id-1`.
- **Text, not Postgres enums,** for status, role and kind: `packages/contracts` owns those values, and adding one needs no migration.
- **Columns without foreign keys:** `feedback.queue_id`/`ticket_id` and `tickets.replaced_by_id`, so ratings and rejoin links outlive deletes, as they did in memory.
- **Delete cascades:**
  - Deleting a queue removes it from counters (`counter_queues` cascade).
  - Deleting a counter clears `counter_id` on tickets and staff.
- **`ticket_events` comes from a database trigger, not the services.** Nothing changes in core, and NestJS gets it for free. Session 7's realtime broadcast can hang off the same table or trigger.
- **RLS on, no policies:** Prisma connects as the table owner and bypasses RLS, and the services do the permission checks. Session 6 adds policies only where the browser reads directly.
- **Service tests on Postgres:**
  - `packages/db/vitest.config.ts` has a `db` project that includes `../core/test/**/*.test.ts`.
  - Its setup file registers `globalThis.__easyqTestRepos`, which empties every table and returns Prisma repositories. `setup()` in core's helpers uses it when it is present.
  - Two core tests that read in-memory internals (`contacts.rows`, and `create` used as an upsert) now go through the port.
- **No `.env` loading in the app code:** Next loads `.env.local` itself, and Prisma's config and the seed load it explicitly. Shell env vars win, which is how tests and `migrate dev` aim at the local database.

### Known issues / notes
- **Vercel needs `DATABASE_URL`** (the pooled URL) in its project env. Without it every API request fails with "DATABASE_URL is required in production". `DIRECT_URL` is only needed where migrations run.
- **Never run `pnpm db:migrate` (`migrate dev`) against Supabase:** it can reset the database. Use a local DB for new migrations, then `pnpm db:deploy`.
- **The Supabase demo data now includes test activity:** a "Supabase Check" ticket in Appointments, and David Wilson called to Counter 1. Session 8's nightly reset will clean the demo; until then it is harmless.
- **The pg pool is 5 connections per server instance.** This is fine on Supavisor's transaction pooler; revisit if Vercel concurrency grows.
- `push_subscriptions` and `daily_stats` exist but nothing writes them yet (sessions 7–8).
- **Rate limiting is still in memory and per instance.**

### Next session
**Session 6: login and permissions.**
- Supabase Auth on the existing login design (email and Google), with sign up and logout.
- The API client sends the Supabase access token as `Authorization: Bearer …`.
- `getActor()` verifies the token itself and loads the user's business and role from `staff`.
- Remove the hard-coded owner@queue.com login and protect `/dashboard`, `/counter` and `/admin`.
- RLS policies for anything the browser reads directly.
- Done when owner A gets 403 on owner B's data for every endpoint, and a new owner can sign up, log in, refresh and stay logged in.

---

## Session 6: login and permissions (2026-12-09)

Branch: `session-06-auth`

### Built
- **Supabase Auth in the browser** (`lib/supabase.ts`, `components/auth/*`). It is used only for signing in and out; business data still goes through the API client.
  - `/login` (Login frame): Continue with Google, email and password, and Forgot password, which leads to the new `/reset-password`. The hard-coded `owner@queue.com` login is gone.
  - `/setup` step 1 (Onboarding "Create your account"): Google, or full name, work email and password. A signed-in owner skips it.
  - `/auth/callback` finishes Google sign-in and routes by role: no business → `/setup`, staff → `/counter`, owner or manager → `/dashboard`.
  - `AuthProvider`/`useAuth()` holds the session (localStorage, refreshed automatically) and `me` from the new `GET /v1/me`.
- **Bearer tokens, verified by the API:**
  - `lib/api-client.ts` sends `Authorization: Bearer <access token>` on every signed-in call; a 401 drops the browser to signed out.
  - New `packages/auth` verifies the Supabase JWT locally (jose, the project's JWKS with ES256, issuer, `authenticated` audience, expiry). Nothing Next-specific, so NestJS reuses it.
- **`route()` checks access before parsing input:**
  - `user` endpoints need a valid token (else 401).
  - `staff`/`owner` endpoints also need a business (else 403).
  - Services still decide owner vs manager vs staff. None of the existing handler files changed.
- **Core:**
  - `Identity` and an `AuthVerifier` port.
  - `AccountService` (`resolve`, `me`, `previewInvite`, `acceptInvite`), which refreshes `lastActiveAt` at most every 5 min.
  - `OnboardingService.run(identity, …)` creates a business plus an owner staff row for someone without one.
  - `StaffRecord.userId` and `inviteToken`; `StaffRepository.findByUserId` and `findByInviteToken`.
  - `Actor.userId` is now the auth user id.
- **Contracts:**
  - New access level `user`.
  - `GET /v1/me`, `GET /v1/public/invites/:token` and `POST /v1/invites/:token/accept`.
  - `onboarding` is now `user` access.
  - `Staff.invitePath`.
- **Invites as links:**
  - Every invite gets a secret token. The Staff tab has "Copy invite link", and inviting someone copies their link straight away.
  - `/invite/[token]` shows "Join <business> as counter staff", then log in or create an account, then Accept. Each link works once, and an account belongs to one business.
- **Guards:**
  - `app/dashboard/layout.tsx` and `app/counter/layout.tsx` wrap the screens in `RequireAuth`.
  - Signed out → `/login?next=…`; no business → `/setup`.
  - Roles per screen come from `lib/auth-routing.ts`: Queues and the counter for every role, Overview for owners and managers, the rest owner-only.
  - `/admin` redirects to `/dashboard`.
  - The header shows the real business name, tabs for the person's role, and an account menu with Log out (also on `/counter`).
- **Database:**
  - Migration `20261209090000_staff_auth` adds `staff.user_id` and `staff.invite_token`, both unique. It is applied to Supabase.
  - The demo's invited member has the link `/invite/demo-invite-vikram-0001`.
- **Tests:** 232 in total (previously 211).
  - core: 98
  - db: 109
  - web: 17. The new `tests/authorization.test.ts` is generated from the contract:
    - 401 with no token, a forged one or a Basic one, on every signed-in endpoint
    - owner B gets 403 on owner A's ids for every endpoint that takes an id
    - lists only ever show the caller's own business
    - someone without a business gets 403 everywhere except `/me` and setup
    - an invited staff member can do counter work but not owner work
    - a coverage check fails if a new endpoint has no case
  - auth: 3 (valid, expired, wrong issuer, wrong audience, forged)
  - contracts: 5
- **Verified on real Supabase:**
  - A script with real Supabase accounts (21/21 checks): sign up, setup, refresh, log in again, owner B gets 403 on 7 kinds of owner A's ids, 401 for no token or a forged one, and staff accept an invite then are allowed or refused correctly.
  - In Chrome:
    - A signed-out visit to `/dashboard` lands on `/login`.
    - Sign-up through `/setup` and setup completion ("You're live") work.
    - After a reload the person is still logged in.
    - Log out works, and `/counter` then sends you to `/login?next=/counter`.
    - Logging in again returns to `/counter`.
    - No console errors.

### Decisions
- **Email confirmation is off** (your choice), because Supabase's built-in mailer only reaches team addresses. "Forgot password?" is wired up, but its email only arrives once custom SMTP is configured.
- **Invites are copyable links** (your choice): no email and no service-role key on the server. The link is the proof, so linking by email address is never done, which matters while confirmation is off.
- **The API never reads cookies.** The token is in the header, and the guards in the browser are only for usability. Data is protected by `route()` and the services.
- **The Actor comes from the `staff` row whose `user_id` is the token's subject.** One business per account; switching businesses can come later.
- **RLS stays on with no policies.** The browser reads no tables directly. Session 7 adds the Realtime channel policy when it does.
- **Without `NEXT_PUBLIC_SUPABASE_URL`** the API accepts no tokens (public pages still work) and the login page says sign-in isn't configured.

### Known issues / notes
- **The seeded demo business has no login** until session 8 adds the demo owner and staff logins. New owners sign up and get their own business.
- **Test accounts in Supabase:** `easyq.e2e.*.mxfx9kr6@gmail.com` (owner A, owner B, staff, browser) and their businesses ("E2E Clinic A/B", "Browser Test Clinic"). Delete them in Supabase → Authentication → Users if you like; their businesses stay until removed in the database.
- **Logging out revokes the refresh token,** but an already-issued access token stays valid until it expires (Supabase default 1 h), because verification is local.
- Running setup again as an owner adds counters rather than replacing them (existing behaviour).
- **Vercel needs** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, plus the Vercel domain in Supabase's redirect URLs.

### Next session
**Session 7: live updates, jobs and turn alerts.**
- A database trigger broadcasts a tiny "queue changed" message on a Supabase Realtime channel per queue, with an RLS policy for that channel.
- `useTicketLive` / `useStaffLive` switch from polling to that channel, with a 30-second fallback poll.
- pg_cron → pg_net → `POST /v1/internal/jobs/tick` every minute: expired holds become missed and the next person is called. A nightly job ends yesterday's leftovers and writes `daily_stats`.
- Web push turn alerts (`/push`, VAPID keys), using `push_subscriptions`.

---

## Session 7: live updates, jobs and turn alerts (2026-12-09)

Branch: `session-07-live-jobs-alerts`

### Built
- **Live updates (Supabase Realtime, no data in the message):**
  - Migration `20261209094153_realtime_jobs_push` adds triggers on `tickets`, `queues`, `counters` and `counter_queues`. They send an empty `changed` broadcast on `queue:<id>` and `business:<id>` (`easyq.broadcast_queue_change()`); a transfer also signals the old queue.
  - RLS policies on `realtime.messages`: `queue:*` for `anon` and `authenticated`; `business:*` only for signed-in members of that business (through `easyq.is_member_topic()`, security definer).
  - `lib/realtime.ts` joins private channels; `hooks/use-signals.ts` debounces signals (250 ms), re-fetches through the API client and sets the poll rate: 30 s while joined, 5 s without realtime.
  - `useTicketLive` (queue topic), `useStaffLive` (business topic), and `useLive` with optional topics: the TV display uses its queues' topics and the Counters grid uses the business topic.
- **Hold time → missed (minute job):**
  - New access level `internal`, and `jobTick: POST /v1/internal/jobs/tick`. `route()` checks `x-job-secret` against `JOB_SECRET` with a constant-time comparison; the API client refuses internal endpoints.
  - `JobService.tick()`: every called ticket not checked in whose hold (business `holdTimeSeconds`) has run out becomes `missed`. If that counter is in use, not paused, still serves the queue and has nobody else called, it calls the next person (`TicketService.callNextFor`).
  - New ports: `listAwaitingCheckIn()`, and `expireHold(id, calledAt, patch)`, a conditional update, so a check-in or "call again" racing the job wins.
  - `easyq.tick()` reads the URL and secret from Supabase Vault and calls `net.http_post`. pg_cron runs `easyq-tick` every minute. `pnpm db:jobs:setup` stores the Vault secrets.
- **Nightly job,** `easyq.nightly()` in plain SQL, scheduled `30 21 * * *` UTC (03:00 IST):
  - Ends earlier days' leftovers: waiting → left, called → missed, serving → served.
  - Upserts `daily_stats` for the last 7 finished days.
  - Renames tickets older than 90 days to "Guest".
  - Deletes push subscriptions of ended tickets and any older than 2 days.
  - Demo reset is session 8.
- **Web push:**
  - `PushSender` port and `noPush`. New `packages/push` (`web-push` 3.6.7, VAPID; 404/410 → "gone").
  - `PushSubscriptionRepository` (upsert by endpoint, `listByTickets`, atomic `claim`, delete).
  - `push_subscriptions` gains `almost_sent_at`, `turn_sent_at`, a required `ticket_id` and a foreign key to the ticket (cascade).
  - `NotificationService`:
    - `subscribe` refuses ended tickets, or when the business has alerts off.
    - `queueChanged` sends "Almost your turn · A-31" and "It's your turn · A-31" once per subscription.
    - Errors are logged, never thrown.
  - `TicketService` runs it after call next, leave, move back, no-show, transfer, served and remove; the tick runs it after expiring holds.
  - `PublicTicket.pushKey` is the VAPID public key, or null when alerts are off.
  - `POST /v1/public/tickets/:token/push` is implemented; no contract endpoint returns 501 any more.
- **Browser:**
  - `public/sw.js`: shows the alert with vibration; a tap focuses or opens the ticket.
  - `app/manifest.ts`, with no `start_url`, so a home-screen app opens the ticket it was added from. Icons come from `app/icon.tsx` (192/512) and the existing `app/apple-icon.tsx`. `appleWebApp` metadata and theme colour.
  - `components/customer/turn-alerts.tsx` on the waiting and almost screens:
    - "Alert me when it's my turn" asks for permission from the tap.
    - Once granted, it subscribes again automatically (for example after a rejoin).
    - When blocked, it says the page will chime instead.
    - On iPhone outside a home-screen app it shows an "Add to Home Screen" guide (3 steps).
  - `hooks/use-turn-alerts.ts`, using the core rule `turnAlert(prev, next)`: chime (three times for "your turn"), vibration, and a flashing tab title until the tab is looked at. `lib/chime.ts` now uses one shared AudioContext, unlocked on the first tap.
  - Copy: "We'll alert you when you're 2nd in line, and again when it's your turn".
- **Tests:** 291 in total (previously 232).
  - core: 119 (job service 10, notifications 9, `turnAlert`/`ordinal`/`holdTimeWords`)
  - db: 137 (core's suite on Postgres, plus: `claim` under concurrency, re-subscribe and cascade, nightly leftovers/stats/anonymise/prune, broadcast triggers installed and harmless without Realtime)
  - web: 23 (tick 401/200 and a missed ticket shown on the ticket page; push route 409 without keys and 400 on a bad body; internal endpoints refuse a signed-in owner)
  - push: 4 (including real payload encryption)
  - auth: 3; contracts: 5
- **Checked on Supabase:**
  - Migration applied: both pg_cron jobs, both policies, `pg_cron` and `pg_net`.
  - An anonymous client joins `queue:<id>` in about 0.4 s and gets the signal before the join request even returns; `business:<id>` is refused to anon ("Unauthorized").
  - In Chrome: the ticket page switched to "Almost your turn" from a leave done elsewhere, with one re-fetch and then no 5 s polling (1 request in 14 s). The TV display re-fetched straight after a leave.
  - `curl` tick: 401 without the secret; with it, `{"expired":2,"called":1}`. It expired two stale demo holds from earlier sessions and called the next person.

### Decisions
- **One `pushKey` field instead of two** (`pushAlerts` plus key): null already means "don't offer alerts".
- **Turn alerts only:** "almost" and "your turn", each claimed once per subscription. "Call again" doesn't alert twice; the in-page chime covers it.
- **The tick calls the next person only for the counter that lost its customer,** and only if that counter is free. A queue that is closed still gets called; closing only stops joins, as before.
- **A wrong or missing job secret is 401;** with no `JOB_SECRET` configured, everyone is refused (and a warning is logged). No new error code.
- **Job functions live in schema `easyq`** (not exposed by Supabase's REST API), and `EXECUTE` is revoked from `PUBLIC`.
- **The tick URL and secret are in Vault,** so after the NestJS move only `pnpm db:jobs:setup` changes.
- **`@easyq/core/rules/customer`** is exported as a subpath, so the ticket page imports `turnAlert` without the rest of core.

### Known issues / notes
- **Production needs env vars before the minute job can work.** Vercel needs `JOB_SECRET` (the same value now in Vault), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`. Until this branch is deployed with them, pg_cron's call gets 404 or 401 every minute (harmless). Vault points at `https://easyq-psi.vercel.app/api/v1/internal/jobs/tick`.
- **`VAPID_SUBJECT` in `.env.local` is a placeholder** (`mailto:alerts@easyq.app`). Use a real contact address in Vercel.
- **Actions that move a queue are slower:** leave took about 1.6 s from a laptop to the Seoul database, against 0.8 s for a read, because the alert check and the extra writes add round trips. Watch this on Vercel.
- **The first Realtime join on a fresh project** logged "MissingPartition" once; the client retried and joined. It doesn't recur.
- **The demo's yesterday tickets** (for example a waiting B-03) stay on the TV until the first nightly run ends them.
- **Not yet verified on real phones:** alerts on a locked Android phone and on an iPhone home-screen app. They need the deployed app with VAPID keys (steps in the PR).
- **Dev server:** once during testing, the Next dev server got stuck in a reload loop on every page; a restart fixed it.

### Next session
**Session 8: demo account.** City Clinic (`is_demo`, open 24 h): 3 queues (A/B/C), 4 counters, an owner and 4 staff, about 11,000 tickets over two months built through the core services with past timestamps, about 3,000 ratings, and 8–15 people always waiting.
- `pnpm db:seed:demo`.
- The minute tick also moves the demo: joins one or two fake customers, and each demo counter calls, serves or marks a no-show.
- The nightly job deletes demo tickets older than two months and resets the demo's queues, counters and settings.
- A "Try the demo" button lands in the owner dashboard with nothing to set up.

---

## Session 8: demo account (2026-12-09)

Branch: `session-08-demo`

### Built
- **City Clinic, the demo** (`packages/db/seed/demo.ts`). It is `is_demo` and open 24 h, so it is live in any time zone.
  - Services: General consultation (A), Lab tests (B), Pharmacy (C).
  - Four counters.
  - Team: owner Dr. Neha Arora, plus Priya, Arjun (manager), Sara and Vikram.
- **Two months of history through the real services.** `buildDemoHistory()` runs `DemoService.step` → `TicketService` minute by minute on in-memory repositories with a stepping clock, then the result is bulk-inserted. Every rule applies, and it takes about 10 s instead of hours of round trips to Seoul.
  - On Supabase: 11,314 tickets, 3,108 ratings (average 4.5), about 4% no-shows and 2% who left.
  - Morning and evening peaks, quieter weekends.
- **`pnpm db:seed:demo`** (`seed/demo-run.ts`; `pnpm db:seed` is the same):
  - Creates or finds the two demo logins, using only the publishable key.
  - Replaces every demo business, including the old "easyQ Demo" and its test activity.
  - Inserts the history in one transaction, with the ticket triggers off: no 11,000 events or broadcasts.
  - Saves the baseline and writes 61 days of `daily_stats`.
  - Takes about 20 s against Supabase.
- **One traffic model** (`core/rules/demo.ts`): arrivals by hour and weekday, per-service share, no-show, leave and feedback rates, names, ratings and a seeded RNG. The history seed and the live simulation both use it, so today's bar looks like every other day.
- **Live simulation in the minute tick** (`DemoService.simulate`, called from `JobService.tick`; `JobTickResponse.demo` reports what it did). Each minute, per demo business:
  - Simulated customers arrive (Poisson), keeping each line between its floor and cap (8–15 waiting in all).
  - A few simulated customers walk away.
  - Each simulated counter checks in, serves (sometimes with a rating) or no-shows its customer, then calls the next one while the line is above its floor.
  - A line with a real visitor in it moves at full speed. A visitor joining at 03:00 IST is called within about 20 minutes, and simulated arrivals top the line back up.
  - Counters whose staff member has a login (Counter 1, the demo staff's) are never driven, so a visitor can run that counter by hand.
  - Visitors' own tickets are never checked in or served for them; the hold time applies as usual.
- **Nightly reset** (migration `20261209143306_demo`):
  - New table `demo_baselines`.
  - `easyq.save_demo_baseline(id)` snapshots the business, settings, queues, counters, counter_queues, staff and the demo logins' auth rows.
  - `easyq.reset_demo()` runs at the end of `easyq.nightly()`. It deletes demo history older than 60 days, restores everything from the baseline and deletes anything a visitor added.
  - `easyq.restore_demo_logins()` runs every 5 min (new pg_cron job `easyq-demo-logins`) and nightly. It puts back the demo logins' password, email and metadata.
  - `easyq.refresh_daily_stats(days)` was pulled out of the nightly job.
  - The tick's pg_net timeout went from 10 s to 30 s.
  - New index on `tickets(business_id, status)`.
- **Guards:** `assertNotDemo` → new error `DEMO_LOCKED` (403) for deleting a service or counter, inviting, removing or re-roling staff, renaming the business, and re-running setup. Settings, opening and closing queues, renaming services and assigning counters stay open, because they reset.
- **"Try the demo":**
  - New endpoint `POST /v1/public/demo/session { role }` → `DemoService.session` → the `DemoSignIn` port. `packages/auth` implements it with Supabase's password grant on the server, so the password never reaches the browser. The browser calls `supabase.auth.setSession`.
  - Home page: a "Try the demo" button → `/dashboard/overview`.
  - `/login`: a "Just looking? Try City Clinic" card with Demo owner (dashboard, analytics, settings) and Demo staff (counter screen).
  - `Membership.isDemo` drives a demo banner on the staff screens, and a demo sign-out uses `scope: "local"` so one visitor logging out doesn't sign out everyone else.
- **Test fixture split:** the old small demo is now `seed/fixture.ts` (`seedFixture`, not a demo), which the handler tests use, so they keep testing real-owner behaviour. The in-memory app seeds City Clinic with a week of history.
- **Faster time helpers:** `serviceDay`/`wallTime` reuse one `Intl.DateTimeFormat` per time zone.
- `apps/web/vercel.json`: `"regions": ["icn1"]` (Seoul, next to the database).
- **Tests:** 333 in total (previously 291).
  - core: 134 (demo rules, simulation, guards, `/me` flag, sessions)
  - db: 157 (core's suite on Postgres, 60-day history checks, seed, and the nightly reset on Postgres)
  - web: 27 (demo session 200/501/400, `/me` and venue, `DEMO_LOCKED` over HTTP, tick with demo counts)
  - auth: 6; push: 4; contracts: 5
- **Checked on Supabase and in Chrome:**
  - Migration applied; seed ran; baseline holds 3 queues, 5 staff and 2 logins; all three cron jobs are scheduled.
  - A visitor's password change made the demo staff login fail (501) until `restore_demo_logins()` put it back (200).
  - Production build in Chrome: Demo owner on `/login` → overview with the banner. Today has 131 served with the 10 am and 6 pm peaks. Month shows 5,292 served, compared with the month before. Counter 1 is paused for Priya.
  - `/v/city-clinic` shows 8 waiting across the three services. No console errors.

### Decisions
- **History is simulated in memory, then bulk-inserted** (the PDF said "call the core services with past timestamps"; it still does, just not over the network).
- **About 185 a day, 8+ always waiting:** by Little's law the average wait is about an hour, so the demo's target wait is 60 min. "A call every minute or two" around the clock would have meant 5× the volume, and a 5×-taller bar for today on the chart.
- **Demo logins are buttons, not printed passwords.** The passwords live in server env (`DEMO_OWNER_PASSWORD`, `DEMO_STAFF_PASSWORD`). Emails default to `owner@demo.easyq.app` / `staff@demo.easyq.app`.
- **The baseline lives in the database,** so the reset is plain SQL (rule 6) and the seed stays the one source of truth.
- **Simulated customers are recognised by name** (`isSimulatedName`); there is no extra column.

### Known issues / notes
- **Vercel needs** `DEMO_OWNER_PASSWORD` and `DEMO_STAFF_PASSWORD` (the same values now in `apps/web/.env.local`), on top of session 7's `JOB_SECRET` and VAPID keys. Without them the demo buttons say the demo isn't available.
- **`vercel.json` is in `apps/web`.** If the Vercel project's Root Directory isn't `apps/web`, set the Function Region to Seoul (icn1) in Project Settings → Functions instead.
- **The tick takes about 1.5–2.5 s** from a laptop to Seoul. From `icn1` it should be well under that.
- **The `next dev` reload loop is back** (every page reloads itself, including `/pricing`; restarting didn't help). Production builds are fine. Worth a look in session 9.
- **The overview reads raw tickets** (about 5,000 a month for the demo); `daily_stats` could serve the longer ranges later.
- **A visitor who changes a demo password breaks that login for up to 5 minutes,** until `restore_demo_logins()` runs.

### Next session
**Session 9: tests, deploy and README.**
- Contract tests over HTTP against `API_URL`.
- Playwright: join, called, served; leave; missed then rejoin; owner A blocked from owner B.
- Sentry free tier, `/v1/health`, and the GitHub Actions keep-alive ping.
- Production deploy on Vercel Hobby with Supabase free.
- README with the demo login and the 45-second promo video.

## Session 9: tests, Sentry, deploy and README (2026-12-09)

Branches: `session-09-launch` (PR #11) and `session-09-followup`

### Built
- **Health touches the database.** `SystemRepository.ping()` is a new port. Prisma runs `SELECT 1`; in memory it's a no-op. `HealthResponse` now includes `database: "ok"`, and a failed ping returns 500.
- **`tests/` workspace package** (`@easyq/tests`), with three HTTP suites:
  - **Contract** (`pnpm test:contract`, 22 tests): every v1 endpoint over HTTP. Each reply is parsed with its zod schema, and every error must match the error shape and its code's status. It also covers 401s, owner B → 403 on owner A's data, staff refusals and the job secret. A coverage test fails if any endpoint in the contract has no case.
  - **Playwright e2e** (`pnpm test:e2e`, 4 specs), with a customer phone and a staff browser:
    - join → called → served
    - leave
    - the hold time runs out → missed → rejoin
    - owner A blocked from owner B
  - **Smoke** (`API_URL=https://easyq.rohittech.in/api pnpm test:smoke`, 6 read-only checks), which can run against production.
- **How the contract and e2e suites run:**
  - They start `next start -p 3100` on a local Postgres (`easyq_e2e`), which is migrated and emptied every run. `resetDatabase()` refuses any non-localhost URL.
  - Sign-in uses three fixed accounts on the real hosted Supabase Auth (`owner-a@`, `owner-b@` and `staff@e2e.easyq.app`, password `E2E_PASSWORD`).
  - Realtime doesn't fire locally, so the specs dispatch `online` to make pages re-fetch.
- **README screenshots** come from a `@screenshots` Playwright spec, run against the live demo (`SCREENSHOTS=1 API_URL=… pnpm --filter @easyq/tests e2e`).
- **CI:** a new `e2e` job (Postgres 15 service, Playwright Chromium, contract and e2e suites, report uploaded on failure). It runs when the repo has the Supabase variables set.
- **Keep-alive** (`.github/workflows/keep-alive.yml`): every 3 days (and on demand) it GETs `${PRODUCTION_URL}/api/v1/health` and fails unless `status` and `database` are both "ok".
- **Sentry** (`@sentry/nextjs`, set up with the wizard):
  - The server, edge and client configs read `NEXT_PUBLIC_SENTRY_DSN` and are off without it, at `tracesSampleRate: 0.1`.
  - `route()` reports the two `INTERNAL` cases, an unexpected error and a response that breaks the contract; 4xx `AppError`s aren't reported.
  - Source maps upload only when `SENTRY_AUTH_TOKEN` is set.
  - The wizard's example page and route were removed after one test error was confirmed in Sentry.
- **Deploy:** https://easyq.rohittech.in on Vercel (root directory `apps/web`); easyq-psi.vercel.app also works.
- **README rewritten:** live link, the 45-second film, screenshots, a Mermaid architecture diagram, queue rules, how to run it, and the tests.
- **Demo always serving** (follow-up):
  - The last customer being served in a demo business stays at the counter until someone else can be called, so the daily volume is unchanged; the seed test checks it.
  - If nobody is called or being served at all (a no-show, or a fresh start), one free counter calls anyway and a new customer joins in their place.
  - A new test runs 60 minutes at 03:00 IST and requires someone being served every minute, with 8 or more waiting.
- **Tests:** 337 in total (core 136, db 159, web 27, auth 6, push 4, contracts 5), plus 22 contract tests, 4 e2e specs and 6 smoke checks.

### Decisions
- **Hosted Supabase Auth with a local Postgres for the HTTP suites.** There's no Docker on this machine, so no local Supabase. The server under test never points at Supabase's database, and the fixed e2e accounts are re-created when missing.
- **The contract suite is backend-agnostic.** It only needs `API_URL`, so session 10+ can point the same suite at NestJS.
- **Sentry is gated on the DSN,** so local runs, tests and CI send nothing. Sampling at 0.1 stays inside the free tier.
- **Custom domain** easyq.rohittech.in is `PRODUCTION_URL` and the README link. pg_cron still calls easyq-psi.vercel.app, which serves the same deployment.

### Findings
- **pg_cron ticks were getting 401 in production,** because Vercel had no `JOB_SECRET` (and no VAPID keys), so the demo had stopped moving. After the env vars were added, every tick since the deploy has returned 200.
- **The demo looked idle at quiet hours.** Arrivals only topped lines up to their floor and counters only called above it, so with about 0.06 arrivals a minute at night the lines sat at 8 and nobody was ever called. The follow-up above fixes it.
  - A first attempt called someone whenever nobody was being served. That raised two months of history from about 11,300 to 16,400 tickets, and the seed test caught it in CI.
  - Holding the last customer instead keeps the volume where it was.

### Known issues / notes
- **The `next dev` reload loop is still there.** Check UI on `pnpm build && next start`.
- **The contract and e2e suites need `pnpm build` first;** they don't build anything themselves.
- **Turbo caches `@easyq/db`'s tests when only `packages/core` changes,** so run `pnpm test --force` after changing the simulation.
- **A failed typecheck right after deleting a route** comes from Next's stale `.next/types`; `pnpm build` regenerates them.

### Next session
**Session 10: the NestJS move.** Start the NestJS app that reuses `packages/core`, `contracts` and `auth` unchanged, and run `pnpm test:contract` against it with `API_URL`.

## Recruiter mode (2026-12-11)

Branch: `recruiter-mode`. Outside the numbered plan: a hidden path for recruiters arriving from the resume, built from the three boards in `claude-design/recruiter-mode/`.

### Built
- **Stage 1, the R-01 ticket** (`components/recruiter/recruiter-ticket.tsx`, `ticket-parts.tsx`): a ticket machine on the hero's right edge.
  - It prints 0.9 s after load, sways, and tilts on hover with the CTA turning lime.
  - × folds it into a lime edge tab, and tapping the tab reprints it.
  - At 820 px and below it becomes a tear-off strip under the header.
  - The only change to `app/page.tsx` is one `<RecruiterTicket />` inside the hero section.
- **Stage 2, the portal** (`portal-transition.tsx`): the board's timings. The ticket tears and the portal opens 0.9 s later from the ticket's real position, then the hero recedes, the dots stretch into lines and "Welcome backstage." appears. It navigates to `/recruiter` 5.1 s after the portal opens, once the overlay has faded to dark. Skip intro navigates straight away.
- **Stage 3, `/recruiter`** (`components/recruiter/backstage/`): the dark backstage page with its seven stops, the sticky LED + rail driven by scroll (`use-journey-scroll.ts`), stops revealed as they scroll in, and SERVED/VERIFIED stamps.
  - The rail maths is a pure `railState()` in `journey.ts`, with tests in `apps/web/tests/recruiter-journey.test.ts`.
  - JetBrains Mono is loaded only on this route. The page is `noindex`.
- **Assets:** the 9 production screenshots are in `public/recruiter/`, and the 10 stack logos are Simple Icons SVGs (CC0) in `public/recruiter/logos/`.
- **Reduced motion:** every animation is off. The ticket, the strip and Skip go straight to `/recruiter`, and all sections show without the reveal.
- **Pinned tab after the hero** (follow-up, 2026-12-12):
  - Once the hero ticket scrolls out of view, it docks as the lime R-01 edge tab, pinned to the right of the viewport for the rest of the landing page. Clicking it starts the journey from the tab.
  - Scrolling back to the hero removes the tab and reprints the ticket.
  - After ×, it stays a tab until tapped. Tapping it at the hero reprints the ticket; tapping it lower down takes the fast lane.
  - Phones get a compact R-01 tab once the strip has scrolled away.
  - The rules are a pure `ticketView()` (`ticket-view.ts`, tested), and docking is an IntersectionObserver on a sentinel under the machine head (or the phone strip).
  - From the pinned tab, the whole page recedes instead of the off-screen hero.

### Decisions
- **Three changes from the boards' copy, agreed with Rohit:**
  - PR #12 shows as merged ("Implemented · PR #12"). The Roadmap's "In progress" and "Planned" columns now describe sessions 10 and 11–13.
  - Stop 01's walkthrough card plays the real 45-second film instead of the placeholder.
- **Keyframes live in a CSS module** (`recruiter.module.css`) with the boards' names, durations and easings. Static layout is Tailwind with the boards' exact values.
- **Every recruiter root sets `line-height: normal`.** The boards inherit it, but Tailwind's preflight sets 1.5.

### Known issues / notes
- **The phone strip uses the board's two positions,** 100 px under a one-row header and 164 px under a wrapped one. It picks between them by measuring the real header, because this header still wraps up to about 450 px while the board assumes it only wraps at 430 px.
- **On viewports shorter than about 700 px,** the bottom of the hanging ticket is clipped by the hero (min(100vh, 900px)), as it would be on the board.
