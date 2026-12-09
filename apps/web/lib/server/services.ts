import { bearerToken, createSupabaseVerifier } from "@easyq/auth"
import { createWebPushSender, vapidFromEnv } from "@easyq/push"
import {
  type Actor,
  type AuthVerifier,
  createConsoleLogger,
  createServices,
  type Identity,
  type Logger,
  type Repositories,
  type Services,
} from "@easyq/core"
import { createInMemoryRepositories, createPrismaClient, createPrismaRepositories, seedDemo } from "@easyq/db"
import { serverEnv } from "./env"

interface Container {
  services: Services
  repos: Repositories
  verifier: AuthVerifier
  logger: Logger
  ready: Promise<void>
}

// Kept on globalThis so dev hot-reloads reuse one database pool (or one in-memory store).
const globalForEasyQ = globalThis as typeof globalThis & { __easyq?: Container }

/** Without a Supabase URL nobody can sign in; public pages still work. */
const noSignIn: AuthVerifier = { verify: async () => null }

function build(overrides: { verifier?: AuthVerifier } = {}): Container {
  const logger = createConsoleLogger(serverEnv.LOG_LEVEL, { app: "web" })
  if (serverEnv.NODE_ENV === "production" && !serverEnv.DATABASE_URL) {
    throw new Error("DATABASE_URL is required in production (Supabase transaction pooler URL)")
  }
  // The one line that picks the store: Postgres when DATABASE_URL is set, otherwise in memory.
  const repos: Repositories = serverEnv.DATABASE_URL
    ? createPrismaRepositories(createPrismaClient(serverEnv.DATABASE_URL))
    : createInMemoryRepositories()
  // Turn alerts: sent with the VAPID keys when all three are set, otherwise nothing is sent.
  const vapid = vapidFromEnv(serverEnv)
  const services = createServices(repos, { logger, push: vapid ? createWebPushSender(vapid) : undefined })
  const verifier =
    overrides.verifier ?? (serverEnv.SUPABASE_URL ? createSupabaseVerifier({ supabaseUrl: serverEnv.SUPABASE_URL }) : noSignIn)
  // The database is seeded once with `pnpm db:seed`; the in-memory store is seeded on every start.
  const ready = serverEnv.DATABASE_URL ? Promise.resolve() : seedDemo(repos, services)
  return { services, repos, verifier, logger, ready }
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
 * Who is calling: the verified Bearer token (Identity) and, when they belong to a
 * business, their Actor. Verification happens here, not in Next.js cookies, so
 * NestJS does exactly the same with the same packages.
 */
export async function authenticate(request: Request): Promise<{ identity: Identity | null; actor: Actor | null }> {
  const c = container()
  await c.ready
  const token = bearerToken(request.headers.get("authorization"))
  const identity = token ? await c.verifier.verify(token) : null
  const actor = identity ? await c.services.accounts.resolve(identity) : null
  return { identity, actor }
}

/** Tests only: a fresh in-memory container with a fake verifier. */
export async function configureForTests(verifier: AuthVerifier): Promise<{ services: Services; repos: Repositories }> {
  globalForEasyQ.__easyq = build({ verifier })
  await globalForEasyQ.__easyq.ready
  return { services: globalForEasyQ.__easyq.services, repos: globalForEasyQ.__easyq.repos }
}
