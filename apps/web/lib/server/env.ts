import { z } from "zod"

/** Server-only settings. Never import this from a client component. */
const ServerEnv = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
  /**
   * Postgres (Supabase pooled URL in production). Unset means the in-memory store, which is
   * refused at request time in production (see services.ts) but allowed during `next build`.
   */
  DATABASE_URL: z.string().url().optional(),
  /** Supabase project URL; access tokens are verified against its published keys. */
  SUPABASE_URL: z.string().url().optional(),
  /** Web push (VAPID) keys for turn alerts. All three, or no push is sent. */
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),
  /** The browser's Supabase key; the server uses it to sign in the shared demo logins. */
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  /** "Try the demo": the demo logins (emails default to DEMO_LOGIN_EMAILS). No password, no demo button. */
  DEMO_OWNER_EMAIL: z.string().optional(),
  DEMO_OWNER_PASSWORD: z.string().optional(),
  DEMO_STAFF_EMAIL: z.string().optional(),
  DEMO_STAFF_PASSWORD: z.string().optional(),
})

export const serverEnv = ServerEnv.parse({
  NODE_ENV: process.env.NODE_ENV,
  LOG_LEVEL: process.env.LOG_LEVEL || undefined,
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  // The browser needs the same URL, so one variable serves both.
  SUPABASE_URL: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY || undefined,
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY || undefined,
  VAPID_SUBJECT: process.env.VAPID_SUBJECT || undefined,
  SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
  DEMO_OWNER_EMAIL: process.env.DEMO_OWNER_EMAIL || undefined,
  DEMO_OWNER_PASSWORD: process.env.DEMO_OWNER_PASSWORD || undefined,
  DEMO_STAFF_EMAIL: process.env.DEMO_STAFF_EMAIL || undefined,
  DEMO_STAFF_PASSWORD: process.env.DEMO_STAFF_PASSWORD || undefined,
})

/**
 * The secret the minute job sends in `x-job-secret` (also stored in Supabase Vault).
 * Read on each call so tests can set it; unset means internal endpoints refuse everyone.
 */
export const jobSecret = (): string | undefined => process.env.JOB_SECRET || undefined
