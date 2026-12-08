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
