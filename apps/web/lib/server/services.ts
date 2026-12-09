import { bearerToken, createDemoSignIn, createSupabaseVerifier, DEMO_LOGIN_EMAILS, type PasswordAccount } from "@easyq/auth"
import { createWebPushSender, vapidFromEnv } from "@easyq/push"
import {
  type Actor,
  type AuthVerifier,
  type DemoSignIn,
  createConsoleLogger,
  createServices,
  type Identity,
  type Logger,
  type Repositories,
  type Services,
} from "@easyq/core"
import { createInMemoryRepositories, createPrismaClient, createPrismaRepositories, seedDemo, seedFixture } from "@easyq/db"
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

/** The demo logins "Try the demo" signs in as, when their passwords are configured. */
function demoSignIn(): DemoSignIn | undefined {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: key, DEMO_OWNER_PASSWORD, DEMO_STAFF_PASSWORD } = serverEnv
  if (!SUPABASE_URL || !key) return undefined
  const accounts: Partial<Record<"owner" | "staff", PasswordAccount>> = {}
  if (DEMO_OWNER_PASSWORD) accounts.owner = { email: serverEnv.DEMO_OWNER_EMAIL ?? DEMO_LOGIN_EMAILS.owner, password: DEMO_OWNER_PASSWORD }
  if (DEMO_STAFF_PASSWORD) accounts.staff = { email: serverEnv.DEMO_STAFF_EMAIL ?? DEMO_LOGIN_EMAILS.staff, password: DEMO_STAFF_PASSWORD }
  return createDemoSignIn({ supabaseUrl: SUPABASE_URL, publishableKey: key, accounts })
}

interface BuildOptions {
  verifier?: AuthVerifier
  demoSignIn?: DemoSignIn
  /** What the in-memory store starts with: City Clinic (the app) or the test fixture (tests). */
  seed?: (repos: Repositories, services: Services) => Promise<void>
}

function build(overrides: BuildOptions = {}): Container {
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
  const services = createServices(repos, {
    logger,
    push: vapid ? createWebPushSender(vapid) : undefined,
    demoSignIn: overrides.demoSignIn ?? demoSignIn(),
  })
  const verifier =
    overrides.verifier ?? (serverEnv.SUPABASE_URL ? createSupabaseVerifier({ supabaseUrl: serverEnv.SUPABASE_URL }) : noSignIn)
  // The database is seeded once with `pnpm db:seed:demo`; the in-memory store gets City Clinic
  // with a week of history on every start.
  const seed = overrides.seed ?? ((r: Repositories) => seedDemo(r))
  const ready = serverEnv.DATABASE_URL ? Promise.resolve() : seed(repos, services)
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

/**
 * Tests only: a fresh in-memory container with a fake verifier, seeded with the test fixture
 * (and City Clinic with a day of history when `demo` is set).
 */
export async function configureForTests(
  verifier: AuthVerifier,
  options: { demo?: boolean; demoSignIn?: DemoSignIn } = {},
): Promise<{ services: Services; repos: Repositories }> {
  globalForEasyQ.__easyq = build({
    verifier,
    demoSignIn: options.demoSignIn ?? { signIn: async () => null },
    seed: async (repos, services) => {
      await seedFixture(repos, services)
      if (options.demo) await seedDemo(repos, { days: 1 })
    },
  })
  await globalForEasyQ.__easyq.ready
  return { services: globalForEasyQ.__easyq.services, repos: globalForEasyQ.__easyq.repos }
}
