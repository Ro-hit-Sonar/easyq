import type { DemoSession, DemoSignIn } from "@easyq/core"

export interface SupabaseAuthOptions {
  /** The project URL, e.g. https://abcd.supabase.co */
  supabaseUrl: string
  /** The publishable (anon) key: the same one the browser uses. No secret key is needed. */
  publishableKey: string
  fetch?: typeof fetch
}

/** The two shared demo logins, unless DEMO_OWNER_EMAIL / DEMO_STAFF_EMAIL say otherwise. */
export const DEMO_LOGIN_EMAILS = { owner: "owner@demo.easyq.app", staff: "staff@demo.easyq.app" } as const

export interface PasswordAccount {
  email: string
  password: string
}

interface TokenReply {
  access_token?: string
  refresh_token?: string
  user?: { id?: string }
  id?: string
  msg?: string
  error_description?: string
}

/** Calls Supabase Auth's REST API with the publishable key. */
function authApi(options: SupabaseAuthOptions) {
  const base = `${options.supabaseUrl.replace(/\/+$/, "")}/auth/v1`
  const doFetch = options.fetch ?? fetch
  return async (path: string, body: unknown): Promise<{ ok: boolean; reply: TokenReply }> => {
    const response = await doFetch(`${base}${path}`, {
      method: "POST",
      headers: { apikey: options.publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const reply = (await response.json().catch(() => ({}))) as TokenReply
    return { ok: response.ok, reply }
  }
}

/** Email + password sign-in: a session, or null when the account or password is wrong. */
export async function signInWithPassword(options: SupabaseAuthOptions, account: PasswordAccount): Promise<(DemoSession & { userId: string }) | null> {
  const { ok, reply } = await authApi(options)("/token?grant_type=password", account)
  if (!ok || !reply.access_token || !reply.refresh_token || !reply.user?.id) return null
  return { accessToken: reply.access_token, refreshToken: reply.refresh_token, userId: reply.user.id }
}

/**
 * The auth user id for an account, creating it when it doesn't exist yet (sign-up, with email
 * confirmation off as configured for easyQ). Used by `pnpm db:seed:demo` for the demo logins.
 */
export async function ensurePasswordUser(options: SupabaseAuthOptions, account: PasswordAccount & { name: string }): Promise<string> {
  const existing = await signInWithPassword(options, account)
  if (existing) return existing.userId
  const { ok, reply } = await authApi(options)("/signup", { email: account.email, password: account.password, data: { full_name: account.name } })
  const id = reply.user?.id ?? reply.id
  if (!ok || !id) throw new Error(`Could not create ${account.email}: ${reply.msg ?? reply.error_description ?? "unknown error"}`)
  if (!reply.access_token) throw new Error(`${account.email} needs email confirmation: turn off "Confirm email" in Supabase, or confirm it`)
  return id
}

/**
 * "Try the demo": signs in as a shared demo login on the server, so the password never reaches
 * the browser. Returns null for a role with no account configured.
 */
export function createDemoSignIn(options: SupabaseAuthOptions & { accounts: Partial<Record<"owner" | "staff", PasswordAccount>> }): DemoSignIn {
  return {
    async signIn(role) {
      const account = options.accounts[role]
      if (!account) return null
      const session = await signInWithPassword(options, account)
      return session ? { accessToken: session.accessToken, refreshToken: session.refreshToken } : null
    },
  }
}
