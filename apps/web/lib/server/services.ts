import { type Actor, createConsoleLogger, createServices, type Logger, type Repositories, type Services } from "@easyq/core"
import {
  createInMemoryRepositories,
  createPrismaClient,
  createPrismaRepositories,
  DEMO_BUSINESS_ID,
  DEMO_OWNER_ID,
  seedDemo,
} from "@easyq/db"
import { serverEnv } from "./env"

interface Container {
  services: Services
  logger: Logger
  ready: Promise<void>
}

// Kept on globalThis so dev hot-reloads reuse one database pool (or one in-memory store).
const globalForEasyQ = globalThis as typeof globalThis & { __easyq?: Container }

function build(): Container {
  const logger = createConsoleLogger(serverEnv.LOG_LEVEL, { app: "web" })
  if (serverEnv.NODE_ENV === "production" && !serverEnv.DATABASE_URL) {
    throw new Error("DATABASE_URL is required in production (Supabase transaction pooler URL)")
  }
  // The one line that picks the store: Postgres when DATABASE_URL is set, otherwise in memory.
  const repos: Repositories = serverEnv.DATABASE_URL
    ? createPrismaRepositories(createPrismaClient(serverEnv.DATABASE_URL))
    : createInMemoryRepositories()
  const services = createServices(repos, { logger })
  // The database is seeded once with `pnpm db:seed`; the in-memory store is seeded on every start.
  const ready = serverEnv.DATABASE_URL ? Promise.resolve() : seedDemo(repos, services)
  return { services, logger, ready }
}

function container(): Container {
  globalForEasyQ.__easyq ??= build()
  return globalForEasyQ.__easyq
}

export async function getServices(): Promise<Services> {
  const c = container()
  await c.ready
  return c.services
}

export const getLogger = (): Logger => container().logger

/**
 * Placeholder until session 6: everyone acting on the dashboard is the demo owner.
 * Session 6 verifies the Supabase access token from the Authorization header instead.
 */
export function getActor(_request: Request): Actor {
  return { userId: DEMO_OWNER_ID, businessId: DEMO_BUSINESS_ID, role: "owner" }
}
