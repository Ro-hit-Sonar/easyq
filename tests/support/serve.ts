import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"
import { DB_DIR, E2E_DATABASE_URL, LOCAL_JOB_SECRET, LOCAL_PORT, WEB_DIR } from "./env"

/**
 * The local server the HTTP suites run against: the production build of apps/web
 * (`next start`) on an empty local Postgres, with sign-in through the real Supabase Auth.
 */

function assertLocal(url: string) {
  const host = new URL(url).hostname
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new Error(`E2E_DATABASE_URL must be a local database (it is emptied on every run), not ${host}`)
  }
}

/** Applies every migration, then empties every table. */
export async function resetDatabase() {
  assertLocal(E2E_DATABASE_URL)
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    cwd: DB_DIR,
    env: { ...process.env, DIRECT_URL: E2E_DATABASE_URL, DATABASE_URL: E2E_DATABASE_URL },
    stdio: ["ignore", "ignore", "inherit"],
  })
  const client = new pg.Client({ connectionString: E2E_DATABASE_URL })
  await client.connect()
  try {
    await client.query(
      `TRUNCATE businesses, settings, queues, counters, counter_queues, staff, tickets, queue_day_counters,
         ticket_events, feedback, contacts, push_subscriptions, daily_stats, demo_baselines RESTART IDENTITY CASCADE`,
    )
  } finally {
    await client.end()
  }
}

/** Starts `next start` on the test database; resolves once /api/v1/health answers. */
export async function startServer(): Promise<ChildProcess> {
  if (!existsSync(join(WEB_DIR, ".next", "BUILD_ID"))) {
    throw new Error("No production build of apps/web: run `pnpm build` first")
  }
  const child = spawn(join(WEB_DIR, "node_modules", ".bin", "next"), ["start", "-p", String(LOCAL_PORT)], {
    cwd: WEB_DIR,
    env: {
      ...process.env,
      NODE_ENV: "production",
      // Shell env beats apps/web/.env.local, so the server never touches Supabase's database.
      DATABASE_URL: E2E_DATABASE_URL,
      DIRECT_URL: E2E_DATABASE_URL,
      JOB_SECRET: LOCAL_JOB_SECRET,
      LOG_LEVEL: process.env.LOG_LEVEL || "warn",
      NEXT_PUBLIC_SENTRY_DSN: "",
      SENTRY_DSN: "",
    },
    stdio: ["ignore", "inherit", "inherit"],
  })
  const health = `http://localhost:${LOCAL_PORT}/api/v1/health`
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`next start exited with ${child.exitCode}`)
    try {
      if ((await fetch(health)).ok) return child
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  child.kill()
  throw new Error(`${health} didn't answer within 60 s`)
}

// `tsx support/serve.ts`: Playwright's webServer, or by hand.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await resetDatabase()
  const child = await startServer()
  console.log(`easyQ test server on http://localhost:${LOCAL_PORT}`)
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal))
  child.on("exit", (code) => process.exit(code ?? 0))
}
