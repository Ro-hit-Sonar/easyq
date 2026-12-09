import type { AuthVerifier, Identity } from "@easyq/core"
import { createRemoteJWKSet, type JWTPayload, type JWTVerifyGetKey, jwtVerify } from "jose"

export interface SupabaseVerifierOptions {
  /** The project URL, e.g. https://abcd.supabase.co */
  supabaseUrl: string
  /** Signing keys. Defaults to the project's published JWKS (fetched once, cached, refreshed on rotation). */
  keys?: JWTVerifyGetKey
}

interface SupabaseClaims extends JWTPayload {
  email?: string
  user_metadata?: { full_name?: string; name?: string }
}

/**
 * Verifies Supabase access tokens locally: signature against the project's JWKS
 * (asymmetric keys, ES256/RS256), issuer, the `authenticated` audience and expiry.
 * No call to Supabase per request, and nothing here depends on Next.js, so the
 * NestJS guard uses the same function.
 */
export function createSupabaseVerifier(options: SupabaseVerifierOptions): AuthVerifier {
  const base = options.supabaseUrl.replace(/\/+$/, "")
  const issuer = `${base}/auth/v1`
  const keys = options.keys ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`))

  return {
    async verify(token: string): Promise<Identity | null> {
      if (!token) return null
      try {
        const { payload } = await jwtVerify<SupabaseClaims>(token, keys, {
          issuer,
          audience: "authenticated",
          algorithms: ["ES256", "RS256"],
        })
        if (!payload.sub || !payload.email) return null
        return {
          userId: payload.sub,
          email: payload.email.toLowerCase(),
          name: payload.user_metadata?.full_name ?? payload.user_metadata?.name ?? "",
        }
      } catch {
        return null
      }
    },
  }
}

/** The token from `Authorization: Bearer <token>`, or null. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = header?.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

export { createDemoSignIn, DEMO_LOGIN_EMAILS, ensurePasswordUser, signInWithPassword, type PasswordAccount, type SupabaseAuthOptions } from "./password"
