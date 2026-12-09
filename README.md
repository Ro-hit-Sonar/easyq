# easyQ

**A digital queue for clinics, banks and service desks.** Customers scan a QR code, join from their own phone and watch their place in line move live. Staff call the next person from a counter screen, and owners see the whole day on a dashboard.

**[Live: easyq.rohittech.in](https://easyq.rohittech.in)**: click **Try the demo** and you land in City Clinic, a busy demo business with two months of history and customers arriving around the clock. You don't need to sign up.

[![CI](https://github.com/Ro-hit-Sonar/easyq/actions/workflows/ci.yml/badge.svg)](https://github.com/Ro-hit-Sonar/easyq/actions/workflows/ci.yml)
[![Keep-alive](https://github.com/Ro-hit-Sonar/easyq/actions/workflows/keep-alive.yml/badge.svg)](https://github.com/Ro-hit-Sonar/easyq/actions/workflows/keep-alive.yml)
![Next.js 16](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white)

[![Watch the 45-second film](apps/web/public/easyq-video/poster.jpg)](https://easyq.rohittech.in/easyq-video/easyQ%20promo.mp4)

▶ **[Watch the 45-second film](https://easyq.rohittech.in/easyq-video/easyQ%20promo.mp4)**

## Try it

| | |
|---|---|
| **Owner dashboard** | [easyq.rohittech.in](https://easyq.rohittech.in), then **Try the demo** |
| **Counter screen** | [/login](https://easyq.rohittech.in/login), then **Demo staff** |
| **Join as a customer** | [/v/city-clinic](https://easyq.rohittech.in/v/city-clinic) on your phone |

The demo logins are buttons, not printed passwords: the server signs you in to a shared demo account. Customers in City Clinic are simulated, and every change you make there is put back overnight.

## Screenshots

| Owner overview | Queues |
|---|---|
| ![Overview: served today, average wait, customers per hour, live counters](docs/screenshots/overview.png) | ![Queues: open/close switch per service, call next, up next](docs/screenshots/queues.png) |
| **TV display** | **Customer phone** |
| ![TV display: now serving, up next and a QR code to join](docs/screenshots/display.png) | <img src="docs/screenshots/venue.png" alt="Venue page: pick a service" width="260"> <img src="docs/screenshots/join.png" alt="Join form" width="260"> |

## What it does

**Customers**
- Scan a poster or open the venue link, pick a service and type a name: no app and no sign-up.
- A live ticket page shows the position, the wait estimate and who's being served now. It moves to "Almost your turn", then turns lime for "It's your turn" with a check-in countdown.
- Web push and in-page chimes alert them when they're 2nd in line and when they're called. On iPhone there's an "Add to Home Screen" guide.
- They can move back 3 places once, leave, rejoin after a missed turn, and rate the visit.

**Staff**: one counter screen
- Call next, Done and call next, Call again, No-show, Transfer to another counter or service, and Pause.
- Keyboard shortcuts (`Space`, `A`, `N`, `T`, `P`), an "Up next" list with search, and a chime when the customer checks in.

**Owners**
- A five-step setup: account, business, services and counters, team, then "You're live" with a printable QR poster.
- Analytics for today, the week or the month: served, average wait, no-shows, customers per hour, live counters, ratings, and wait against target.
- Queue rules, opening hours, the team with invite links and roles, printables, and a TV display page.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js pages<br/>(customer, counter, dashboard, TV)"]
    Client["lib/api-client.ts<br/>(the only fetch)"]
    UI --> Client
  end

  subgraph Vercel["Vercel (Hobby)"]
    Routes["/api/v1 route handlers<br/>(≤15 lines: validate, call a service)"]
    Core["packages/core<br/>services + rules"]
    Repos["packages/db<br/>Prisma repositories"]
    Routes --> Core --> Repos
  end

  subgraph Supabase["Supabase (free)"]
    PG[("Postgres<br/>RLS on every table")]
    Auth["Auth<br/>(email, Google)"]
    RT["Realtime<br/>empty 'changed' signals"]
    Cron["pg_cron<br/>minute tick · nightly"]
  end

  Client -- "Bearer token, zod contract" --> Routes
  Repos --> PG
  UI -. "sign in" .-> Auth
  Routes -. "verify JWT (JWKS)" .-> Auth
  PG -- "trigger" --> RT -. "re-fetch" .-> UI
  Cron -- "pg_net POST /v1/internal/jobs/tick" --> Routes
  GH["GitHub Actions<br/>keep-alive every 3 days"] -- "GET /v1/health" --> Routes
  Core -- "web push (VAPID)" --> Phone["Customer's phone"]
```

- **One contract.** Every request and response is a zod schema in `packages/contracts`, versioned under `/api/v1`. The browser calls the API only through `lib/api-client.ts`, which is built from that list.
- **No business logic in Next.js.** Route handlers parse input, call a service in `packages/core` and return its result. Core imports nothing from Next, React, Prisma or Supabase, so a NestJS backend can reuse it unchanged (the next step).
- **Repositories behind interfaces.** Services depend on ports. Prisma implements them for Postgres, and in-memory versions back the unit tests and the no-database dev mode.
- **Live updates carry no data.** Database triggers broadcast an empty `changed` message on `queue:<id>` and `business:<id>`, and pages re-fetch through the API. If Realtime is unavailable, they fall back to polling.
- **Scheduled jobs live in the database.**
  - pg_cron calls the minute tick (expired holds become missed, the next person is called, the demo moves).
  - A nightly SQL job ends yesterday's leftovers, writes `daily_stats`, anonymises tickets older than 90 days and resets the demo.
  - A GitHub Actions ping every three days keeps the free Supabase project awake.
- **Auth.** Supabase Auth in the browser; the API verifies the access token itself (JWKS) and every service method checks the caller's business and role. Owner A gets 403 on owner B's data for every endpoint, and CI proves it.

## Queue rules

All of these are pure functions in `packages/core/src/rules`, with unit tests.

- **Ticket numbers** are per service per day in the business's time zone (`A-07`). They come from one atomic upsert, so two joins never get the same number.
- **Position is computed, never stored:** waiting tickets ordered by join time, then number. Call next takes the head of the line with `FOR UPDATE SKIP LOCKED`, so two counters never call the same person.
- **Stage** (waiting → almost → your turn → checked in → served / missed / left) is computed in core, and each page shows the screen for its stage.
  - "Almost" means 2nd in line or closer (configurable).
  - "Your turn" lasts the hold time (default 2 minutes) until check-in.
- **Hold time:** a called customer who doesn't check in in time is marked missed by the minute job, and that counter calls the next person. Missed customers can rejoin once, at the back.
- **Move back:** once per ticket, a waiting customer can give up 3 places (configurable).
- **Transfer:** to another counter (the customer stays called), or to another service (back to waiting, with a new number but keeping their place by join time).
- **Wait estimate:** people ahead × the average of today's last 10 service times, or the service's set minutes until there is data.
- **Opening hours and max size** are checked when someone joins. Closing a queue stops joins but never drops anyone already in line.

## Run it locally

Requires Node.js 20+ and pnpm 10.

```bash
git clone https://github.com/Ro-hit-Sonar/easyq.git && cd easyq
pnpm install
pnpm dev                 # http://localhost:3000
```

With no environment variables it runs on an in-memory store seeded with City Clinic. For the full setup:
1. Copy `apps/web/.env.example` to `apps/web/.env.local` and add your Supabase URL and publishable key, the pooled `DATABASE_URL`, `DIRECT_URL`, `JOB_SECRET`, the VAPID keys and Sentry. Every variable is explained in that file.
2. Run `pnpm db:deploy`, then `pnpm db:seed:demo`, then `JOB_TICK_URL=… pnpm db:jobs:setup`.

## Tests

| Command | What runs |
|---|---|
| `pnpm test` | Unit tests for rules and services, plus route-handler tests. With `TEST_DATABASE_URL` set, core's service suite runs again on Postgres along with the repository and SQL-job tests. |
| `pnpm test:contract` | Calls **every v1 endpoint over HTTP** and checks each reply against the zod contract, including 401s, owner-isolation 403s and the job secret. A coverage test fails if an endpoint has no case. The same suite will run against NestJS. |
| `pnpm test:e2e` | Playwright with a customer's phone and a staff browser: join → called → served; leave; hold runs out → missed → rejoin; owner A blocked from owner B. |
| `API_URL=https://easyq.rohittech.in/api pnpm test:smoke` | Read-only checks against production. |

The contract and e2e suites build nothing themselves: run `pnpm build` first. They start `next start` on a fresh local Postgres (`E2E_DATABASE_URL`, default `easyq_e2e`), and the server is never pointed at Supabase's database. Sign-in uses three fixed test accounts on the real Supabase Auth, with their password in `E2E_PASSWORD` (`tests/.env.local`). CI runs all of this on every pull request.

## Project structure

```
apps/web/             Next.js 16: pages, components, thin /api/v1 route handlers, the API client, Sentry
packages/contracts/   zod schemas, error shape and the v1 endpoint list (shared by every backend)
packages/core/        services, pure rules, repository interfaces, in-memory repositories
packages/db/          Prisma schema, SQL migrations (triggers, RLS, pg_cron jobs), repositories, demo seed
packages/auth/        Supabase token verification and demo sign-in (shared with NestJS later)
packages/push/        web push (VAPID)
tests/                contract tests over HTTP and Playwright end-to-end tests
```

Built on free tiers only: Vercel Hobby, Supabase free, GitHub Actions and Web Push. There's no SMS or WhatsApp: customers follow their live ticket page.

## Author

Built by [Rohit Sonar](https://github.com/Ro-hit-Sonar).

## Notes on the marketing page

### Design assets

The marketing page is built from the design export in `Full website-html/`
(a visual-design-tool mockup — reference only, not part of the build).

| Path | Used by |
|---|---|
| `apps/web/public/hero-queue.jpg` | Homepage hero, CTA band, login artwork, 404 |
| `apps/web/public/app-phone.png` | The hand-held phone in "Built for every screen" |
| `apps/web/public/easyq-video/easyQ promo.mp4` | The 45s film in the panel after "Meet easyQ" |
| `apps/web/public/easyq-video/poster.jpg` | Its poster frame (extracted at 0:08) |

`.photo-hero` in `apps/web/app/globals.css` layers the photo over a CSS gradient of the
same scene, so the page still renders if the image is missing. The film is
`preload="none"` and only starts fetching when its panel scrolls into view —
it is ~26MB, so it must never load on first paint; only the 33KB poster is
fetched up front. `apps/web/components/marketing/intro-video.tsx` carries its own
transport (play/pause, seek, volume, fullscreen) and the chapter marks, whose
timestamps were read off the actual footage. Every other mockup (phones,
ticket cards, counter boards, the dashboard) is styled markup in
`apps/web/components/marketing/device-mocks.tsx`, not an image.

### Layout

The design is authored on a 1440px canvas. Marketing sections use the `.shell`
utility (`apps/web/app/globals.css`) so backgrounds stay full-bleed while content holds
that measure — without it the page stretches edge to edge on a wide monitor.
