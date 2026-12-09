import { existsSync } from "node:fs"
import { userInfo } from "node:os"
import { fileURLToPath } from "node:url"

/**
 * Settings for the HTTP suites. Shell env wins; then tests/.env.local (E2E_PASSWORD), then
 * apps/web/.env.local (the Supabase URL and publishable key). Values are never printed.
 */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export const WEB_DIR = here("../../apps/web/")
export const DB_DIR = here("../../packages/db/")

for (const file of [here("../.env.local"), here("../../apps/web/.env.local")]) {
  if (existsSync(file)) process.loadEnvFile(file)
}

export const LOCAL_PORT = 3100
export const LOCAL_JOB_SECRET = "e2e-job-secret"

/** Set API_URL to test a deployed backend (Vercel today, NestJS later); otherwise a local server is started. */
export const remoteApi = process.env.API_URL || null
export const API_URL = (remoteApi ?? `http://localhost:${LOCAL_PORT}/api`).replace(/\/+$/, "")
/** The web app's origin, for Playwright. */
export const BASE_URL = process.env.BASE_URL || API_URL.replace(/\/api$/, "")

/** The local server's database. Emptied before every run, so it must never be Supabase. */
export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL || `postgresql://${userInfo().username}@localhost:5432/easyq_e2e`

/** The minute job's secret: ours for the local server, or JOB_SECRET for a remote one (optional). */
export const JOB_SECRET = remoteApi ? process.env.JOB_SECRET || null : LOCAL_JOB_SECRET

export function supabaseAuth() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (apps/web/.env.local or the shell)")
  }
  return { supabaseUrl, publishableKey }
}

export function e2ePassword(): string {
  const password = process.env.E2E_PASSWORD
  if (!password) throw new Error("Set E2E_PASSWORD (tests/.env.local or the shell): the test accounts' password")
  return password
}
