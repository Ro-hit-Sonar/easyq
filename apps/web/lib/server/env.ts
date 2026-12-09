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
})

export const serverEnv = ServerEnv.parse({
  NODE_ENV: process.env.NODE_ENV,
  LOG_LEVEL: process.env.LOG_LEVEL || undefined,
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  // The browser needs the same URL, so one variable serves both.
  SUPABASE_URL: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
})
