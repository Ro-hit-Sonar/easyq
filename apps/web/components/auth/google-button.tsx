"use client"

import { useState } from "react"
import { errorMessage } from "@/lib/api-client"
import { supabase } from "@/lib/supabase"
import { cn } from "@/lib/utils"

/** Sends the person to Google; they come back to /auth/callback, which routes them on. */
export async function signInWithGoogle(next: string | null) {
  const client = supabase()
  if (!client) throw new Error("Sign-in isn't set up on this site yet.")
  const back = new URL("/auth/callback", window.location.origin)
  if (next) back.searchParams.set("next", next)
  const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back.toString() } })
  if (error) throw error
}

export function GoogleButton({ next, onError, className }: { next: string | null; onError: (message: string) => void; className?: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true)
        signInWithGoogle(next).catch((e) => {
          onError(errorMessage(e, "Google sign-in isn't available right now."))
          setBusy(false)
        })
      }}
      className={cn(
        "flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-mist bg-white text-body font-semibold text-ink transition-colors hover:bg-surface disabled:opacity-60",
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.2-2.1 3.5-5.2 3.5-8.8z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
      </svg>
      Continue with Google
    </button>
  )
}

/** `?next=` from the current URL, read in the browser (no Suspense boundary needed). */
export function nextFromUrl(): string | null {
  return typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next")
}
