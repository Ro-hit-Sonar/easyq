/** Lists the backstage page renders, copied from the board (RecruiterMode.dc.html). */

export type TestSuite = { name: string; tool: string; count: number; proves: string; color: string }

export const TESTS: TestSuite[] = [
  { name: "Core rules and services", tool: "Vitest · in-memory, fake clock", count: 136, proves: "Every queue rule and service: stages, holds, transfers, insights, jobs, the demo.", color: "#CDF83C" },
  { name: "Database", tool: "Vitest · real Postgres", count: 159, proves: "Core’s suite again on Postgres, plus concurrency, triggers and nightly SQL.", color: "#CDF83C" },
  { name: "Route handlers", tool: "Vitest · in-process", count: 27, proves: "Real route files and the generated 401/403 matrix for every endpoint.", color: "#8F98E3" },
  { name: "Auth, push, contracts", tool: "Vitest", count: 15, proves: "Forged and expired JWTs, real push payload encryption.", color: "#8F98E3" },
  { name: "Contract over HTTP", tool: "Production build", count: 22, proves: "Every v1 endpoint, each reply parsed against its zod schema.", color: "#B9BDC7" },
  { name: "End-to-end", tool: "Playwright · Chromium", count: 4, proves: "A phone and a staff browser side by side: join, called, served, missed, rejoin.", color: "#B9BDC7" },
  { name: "Production smoke", tool: "Read-only, live site", count: 6, proves: "Health, demo busy, demo sign-in, anonymous refused, job secret enforced.", color: "#B9BDC7" },
]

/** Bar width relative to the largest suite (159), at least 3%. */
export const testBarWidth = (count: number) => `${Math.max(3, Math.round((count / 159) * 100))}%`

export const RELEASE: { t: string; d: string }[] = [
  { t: "Pull request", d: "CI runs and Vercel builds a preview" },
  { t: "Migrations", d: "Applied with migrate deploy, never migrate dev" },
  { t: "Health check", d: "SELECT 1 through the repository port" },
  { t: "Minute job", d: "pg_net response codes read in Postgres" },
  { t: "Smoke suite", d: "Six read-only checks against the live site" },
  { t: "Sentry test event", d: "Error tracking confirmed end to end" },
]

export const DECISIONS: { what: string; alt: string; why: string }[] = [
  { what: "Business logic in a framework-free core", alt: "Logic in route handlers", why: "A second backend can reuse it, and core runs on two stores. Cost: more interfaces to maintain." },
  { what: "Concurrency enforced in Postgres", alt: "Locks in app memory", why: "Serverless instances share nothing. SKIP LOCKED, atomic upserts and compare-and-set hold under any number of instances." },
  { what: "Realtime signals with no data", alt: "Broadcasting rows", why: "No personal data on the wire and one place for permissions. Cost: one extra request per change." },
  { what: "Scheduled jobs in pg_cron", alt: "Cron inside the app", why: "Jobs survive a backend swap and secrets stay in Vault." },
  { what: "Web push plus in-page alerts", alt: "SMS or WhatsApp", why: "Customers never share a phone number. Cost: iPhone needs the home-screen guide." },
  { what: "Text statuses, not enums", alt: "Postgres enums", why: "The contract owns the values, so a new one needs no migration." },
  { what: "Verify JWTs locally (JWKS)", alt: "Asking Supabase per request", why: "Any backend can verify. Trade-off: an access token stays valid until expiry after logout." },
]

/** Logos are Simple Icons (CC0) in public/recruiter/logos. */
export const STACK: { logo: string; tool: string; why: string }[] = [
  { logo: "nextdotjs", tool: "Next.js 16", why: "Pages and the first API delivery in one deployable, with file-based metadata and manifest." },
  { logo: "typescript", tool: "TypeScript (strict)", why: "One language end to end; contract types flow from zod to client to server." },
  { logo: "zod", tool: "zod", why: "Runtime validation and static types from one definition, shared by both backends and the tests." },
  { logo: "pnpm", tool: "pnpm + Turborepo", why: "Enforced package boundaries: core can’t import Next or Prisma." },
  { logo: "supabase", tool: "Supabase Postgres", why: "Real Postgres locks, triggers and RLS, with Realtime, pg_cron and Vault alongside." },
  { logo: "prisma", tool: "Prisma 7", why: "Typed queries, with raw SQL where locking matters." },
  { logo: "tailwindcss", tool: "Tailwind + Radix UI", why: "Tokens mirror the design frames; accessible dialogs without hand-built focus management." },
  { logo: "vitest", tool: "Vitest + Playwright", why: "Fast unit runs on two stores; phone and desktop browsers in one e2e test." },
  { logo: "vercel", tool: "Vercel", why: "A preview per PR, region pinning next to the database, analytics and Firewall." },
  { logo: "sentry", tool: "Sentry", why: "Server, edge and browser errors, enabled only where a DSN is set." },
]
