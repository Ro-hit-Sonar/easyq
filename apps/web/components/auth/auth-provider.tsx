"use client"

import type { MeResponse } from "@easyq/contracts"
import type { Session } from "@supabase/supabase-js"
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { api, configureAuth, isApiError } from "@/lib/api-client"
import { supabase } from "@/lib/supabase"

type Status = "loading" | "signed_out" | "signed_in"

interface AuthState {
  status: Status
  session: Session | null
  /** The signed-in person and their business, from GET /v1/me. Null while loading or signed out. */
  me: MeResponse | null
  /** Re-reads /v1/me, e.g. after setup or accepting an invite. */
  refreshMe: () => Promise<MeResponse | null>
  signOut: () => Promise<void>
  /** False when the Supabase project isn't configured; sign-in is then unavailable. */
  enabled: boolean
}

const AuthContext = createContext<AuthState | null>(null)

/**
 * Holds the Supabase session (localStorage, refreshed automatically) and hands its
 * access token to the API client. Who the person is inside easyQ comes from the API.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = supabase()
  const [status, setStatus] = useState<Status>(client ? "loading" : "signed_out")
  const [session, setSession] = useState<Session | null>(null)
  const [me, setMe] = useState<MeResponse | null>(null)
  const userId = useRef<string | null>(null)

  const refreshMe = useCallback(async () => {
    try {
      const next = await api.account.me()
      setMe(next)
      return next
    } catch (e) {
      if (isApiError(e) && e.status === 401) setStatus("signed_out")
      return null
    }
  }, [])

  useEffect(() => {
    if (!client) return
    configureAuth({
      accessToken: async () => (await client.auth.getSession()).data.session?.access_token ?? null,
      // The API said the token is no good: drop to signed out and let the guards redirect.
      onUnauthorized: () => setStatus("signed_out"),
    })
    const apply = (next: Session | null) => {
      setSession(next)
      if (!next) {
        userId.current = null
        setMe(null)
        setStatus("signed_out")
        return
      }
      setStatus("signed_in")
      if (userId.current !== next.user.id) {
        userId.current = next.user.id
        setMe(null)
        void refreshMe()
      }
    }
    void client.auth.getSession().then(({ data }) => apply(data.session))
    const { data } = client.auth.onAuthStateChange((_event, next) => apply(next))
    return () => data.subscription.unsubscribe()
  }, [client, refreshMe])

  // The demo logins are shared by every visitor: signing out ends only this browser's session.
  const signOut = useCallback(async () => {
    await client?.auth.signOut({ scope: me?.membership?.isDemo ? "local" : "global" })
  }, [client, me])

  const value = useMemo(
    () => ({ status, session, me, refreshMe, signOut, enabled: client !== null }),
    [status, session, me, refreshMe, signOut, client],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>")
  return value
}
