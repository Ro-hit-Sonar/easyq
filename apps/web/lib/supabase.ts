import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { publicEnv } from "./env"

let client: SupabaseClient | null | undefined

/**
 * The browser's Supabase client, used ONLY for signing in and out and for content-free
 * "changed" signals on Realtime (lib/realtime.ts). Business data always goes through
 * lib/api-client.ts (rule 3). The session lives in localStorage and refreshes itself;
 * the API reads the access token from the Authorization header, never from cookies.
 * Null when the project isn't configured.
 */
export function supabase(): SupabaseClient | null {
  if (client !== undefined) return client
  const url = publicEnv.NEXT_PUBLIC_SUPABASE_URL
  const key = publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  client =
    url && key
      ? createClient(url, key, {
          auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        })
      : null
  return client
}
