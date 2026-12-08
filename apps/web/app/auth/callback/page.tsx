"use client"

import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { AuthCard } from "@/components/auth/auth-card"
import { nextFromUrl } from "@/components/auth/google-button"
import { api, errorMessage } from "@/lib/api-client"
import { homeFor, safeNext } from "@/lib/auth-routing"
import { supabase } from "@/lib/supabase"

/**
 * Where Google (and email links) send people back. The Supabase client swaps the
 * `?code=` for a session on load; then we ask the API who they are and route them on.
 */
export default function AuthCallbackPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const failure = params.get("error_description") ?? params.get("error")
    if (failure) return setError(failure)
    const client = supabase()
    if (!client) return setError("Sign-in isn't set up on this site yet.")
    void (async () => {
      const code = params.get("code")
      // detectSessionInUrl usually exchanges the code already; this covers the case it hasn't.
      let { data } = await client.auth.getSession()
      if (!data.session && code) {
        const exchanged = await client.auth.exchangeCodeForSession(code)
        if (exchanged.error) return setError(exchanged.error.message)
        data = { session: exchanged.data.session }
      }
      if (!data.session) return setError("We couldn't finish signing you in. Please try again.")
      try {
        router.replace(safeNext(nextFromUrl()) ?? homeFor(await api.account.me()))
      } catch (e) {
        setError(errorMessage(e))
      }
    })()
  }, [router])

  if (error) {
    return (
      <AuthCard title="Sign-in didn't finish" sub={error}>
        <Link href="/login" className="font-semibold text-indigo hover:underline">
          Back to log in
        </Link>
      </AuthCard>
    )
  }
  return (
    <AuthCard title="Signing you in…">
      <Loader2 className="h-5 w-5 animate-spin text-slate" aria-label="Loading" />
    </AuthCard>
  )
}
