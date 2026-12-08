import { z } from "zod"

/**
 * Browser-safe settings. `NEXT_PUBLIC_*` values are inlined at build time, so
 * each one must be read by its literal name here.
 */
const PublicEnv = z.object({
  /** Base URL of the easyQ API. Defaults to this app's own `/api`. Point it at NestJS later. */
  NEXT_PUBLIC_API_URL: z
    .string()
    .trim()
    .refine((v) => v.startsWith("/") || /^https?:\/\//.test(v), "Must be a path like /api or an http(s) URL")
    .transform((v) => v.replace(/\/+$/, ""))
    .default("/api"),
  /** Supabase project, for sign-in only. Business data never comes from Supabase directly. */
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
})

export const publicEnv = PublicEnv.parse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
})
