import { z } from "zod"

/** Server-only settings. Never import this from a client component. */
const ServerEnv = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
    /** Postgres (Supabase pooled URL in production). Unset in dev/test means the in-memory store. */
    DATABASE_URL: z.string().url().optional(),
  })
  .refine((env) => env.NODE_ENV !== "production" || env.DATABASE_URL, {
    message: "DATABASE_URL is required in production",
    path: ["DATABASE_URL"],
  })

export const serverEnv = ServerEnv.parse({
  NODE_ENV: process.env.NODE_ENV,
  LOG_LEVEL: process.env.LOG_LEVEL || undefined,
  DATABASE_URL: process.env.DATABASE_URL || undefined,
})
