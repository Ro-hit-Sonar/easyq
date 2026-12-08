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
