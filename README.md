# EasyQ

**Digital queue management that replaces physical queues with QR check-in and live position tracking.**

[**Live demo**](https://easyq-psi.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)

<!-- Add a screenshot or GIF of the dashboard and a customer's queue page here, e.g. ![Dashboard](docs/dashboard.png) -->

## What it does

Businesses create a queue, display its QR code, and customers join from their own phones, so nobody has to stand in a line or wait for a paper token.

**For the business (dashboard)**
- Create and manage queues
- Show a QR code that customers scan to join
- Serve the next customer, remove someone, or delete a queue

**For the customer**
- Join by scanning the QR code and entering a name
- See their live position in the queue, refreshed every 5 seconds

## Tech stack

- **Framework:** Next.js 16 (App Router), React, TypeScript, pnpm + Turborepo monorepo
- **UI:** Tailwind CSS, shadcn/ui (Radix UI), Framer Motion, Recharts
- **QR codes:** `qrcode`
- **Data:** versioned REST API (`/api/v1`, zod contract) with real-time updates by polling
- **Hosting:** Vercel

## API

A versioned REST API under `/api/v1`. Request and response shapes are zod schemas in
`packages/contracts`; the frontend calls it only through `apps/web/lib/api-client.ts`.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/v1/health` | Health check |
| `GET` | `/api/v1/queues` | List the business's queues with today's tickets |
| `POST` | `/api/v1/queues` | Create a queue |
| `DELETE` | `/api/v1/queues/:id` | Delete a queue |
| `POST` | `/api/v1/tickets/:id/served` | Mark a ticket served |
| `DELETE` | `/api/v1/tickets/:id` | Remove a ticket |
| `GET` | `/api/v1/public/queues/:slug` | Public queue info for the join page |
| `POST` | `/api/v1/public/queues/:id/tickets` | Join a queue (returns a ticket token) |
| `GET` | `/api/v1/public/tickets/:token` | A customer's ticket and live position |
| `POST` | `/api/v1/public/tickets/:token/leave` | Leave the queue |

The rest of the v1 contract (counter, settings, analytics, display…) is defined and
returns `501` until it is built. Errors always look like `{ "error": { "code", "message" } }`.

## Getting started

Requires Node.js 20+ and [pnpm](https://pnpm.io/) 10. No environment variables are needed.

```bash
git clone https://github.com/Ro-hit-Sonar/easyq.git
cd easyq
pnpm install
pnpm dev        # http://localhost:3000
pnpm test       # unit and handler tests
pnpm typecheck
pnpm build
```

Optional settings are documented in `apps/web/.env.example`.

## Project structure

```
apps/web/             Next.js app: pages, components, thin /api/v1 route handlers, API client
packages/contracts/   zod schemas and the v1 endpoint list (shared by every backend)
packages/core/        queue and ticket services, repository interfaces, in-memory repositories
packages/db/          repository implementations and seeds
```

Business logic lives in `packages/core`, so the API can move to NestJS without touching the frontend.

## Known limitations

- Data is still stored **in server memory**, so it resets when the server restarts and is not shared across serverless instances. Postgres (Supabase + Prisma) comes next.
- The business login is a front-end demo with hardcoded credentials in the source, so it does not provide real authentication. Add proper auth before using this for a real business.

## Author

Built by [Rohit Sonar](https://github.com/Ro-hit-Sonar).

## Design assets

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

## Layout

The design is authored on a 1440px canvas. Marketing sections use the `.shell`
utility (`apps/web/app/globals.css`) so backgrounds stay full-bleed while content holds
that measure — without it the page stretches edge to edge on a wide monitor.
