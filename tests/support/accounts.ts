import { ensurePasswordUser, signInWithPassword } from "@easyq/auth"
import { e2ePassword, supabaseAuth } from "./env"

/**
 * Fixed test logins on the real Supabase Auth project (email confirmation is off).
 * Only these auth rows live in Supabase; every business they create lives in the test database.
 */
export const accounts = {
  ownerA: { email: "owner-a@e2e.easyq.app", name: "E2E Owner A" },
  ownerB: { email: "owner-b@e2e.easyq.app", name: "E2E Owner B" },
  staff: { email: "staff@e2e.easyq.app", name: "E2E Staff" },
} as const
export type Account = keyof typeof accounts

export interface Session {
  accessToken: string
  refreshToken: string
  userId: string
}

const sessions = new Map<Account, Promise<Session>>()

async function signIn(who: Account): Promise<Session> {
  const auth = supabaseAuth()
  const account = { ...accounts[who], password: e2ePassword() }
  await ensurePasswordUser(auth, account)
  const session = await signInWithPassword(auth, account)
  if (!session) throw new Error(`Could not sign in ${account.email}`)
  return session
}

/** A Supabase session for a test account (created on first use), cached for the run. */
export function sessionFor(who: Account): Promise<Session> {
  if (!sessions.has(who)) sessions.set(who, signIn(who))
  return sessions.get(who)!
}

export const tokenFor = async (who: Account) => (await sessionFor(who)).accessToken
