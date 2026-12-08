import { type Actor, createConsoleLogger, createServices, type Logger, type Services } from "@easyq/core"
import { createInMemoryRepositories, DEMO_BUSINESS_ID, DEMO_OWNER_ID, seedInMemoryDemo } from "@easyq/db"
import { serverEnv } from "./env"

interface Container {
  services: Services
  logger: Logger
  ready: Promise<void>
}

// Kept on globalThis so dev hot-reloads don't wipe the in-memory store.
const globalForEasyQ = globalThis as typeof globalThis & { __easyq?: Container }

function build(): Container {
  const logger = createConsoleLogger(serverEnv.LOG_LEVEL, { app: "web" })
  // The one line session 5 changes: in-memory → Prisma repositories.
  const repos = createInMemoryRepositories()
  const services = createServices(repos, { logger })
  return { services, logger, ready: seedInMemoryDemo(repos, services) }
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
