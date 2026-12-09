"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Loader2, MonitorSmartphone, LayoutDashboard } from "lucide-react"
import { useAuth } from "@/components/auth/auth-provider"
import { api, errorMessage } from "@/lib/api-client"
import { supabase } from "@/lib/supabase"
import { cn } from "@/lib/utils"

type DemoRole = "owner" | "staff"

/** Where each demo login lands: the owner on the analytics, the staff member on the counter. */
const DEMO_HOME: Record<DemoRole, string> = { owner: "/dashboard/overview", staff: "/counter" }

/**
 * Signs in as a shared demo login. The server signs in (the password never reaches the browser)
 * and hands back a session, which the browser keeps like any other.
 */
export function useTryDemo() {
  const router = useRouter()
  const [pending, setPending] = useState<DemoRole | null>(null)
  const [error, setError] = useState<string | null>(null)

  const start = async (role: DemoRole) => {
    setError(null)
    const client = supabase()
    if (!client) return setError("The demo needs sign-in, which isn't set up on this site yet.")
    setPending(role)
    try {
      const { session } = await api.public.demoSession(role)
      const { error: sessionError } = await client.auth.setSession({
        access_token: session.accessToken,
        refresh_token: session.refreshToken,
      })
      if (sessionError) throw sessionError
      router.replace(DEMO_HOME[role])
    } catch (e) {
      setError(errorMessage(e, "The demo couldn't start. Please try again."))
      setPending(null)
    }
  }
  return { start, pending, error }
}

/** The home page's "Try the demo": straight into City Clinic's owner dashboard. */
export function TryDemoButton({ className }: { className?: string }) {
  const { start, pending, error } = useTryDemo()
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => void start("owner")}
        disabled={pending !== null}
        className={cn(
          "flex h-14 items-center gap-2 rounded-full bg-ink px-[26px] text-[17px] font-semibold text-white disabled:opacity-70",
          className,
        )}
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Try the demo
      </button>
      {error && (
        <p role="alert" className="rounded-field bg-error px-3 py-1.5 text-caption text-[#8A2418]">
          {error}
        </p>
      )}
    </div>
  )
}

/** The login page's demo accounts: one click each, no password to type. */
export function DemoLogins({ onStart }: { onStart?: () => void }) {
  const { start, pending, error } = useTryDemo()
  const accounts = [
    { role: "owner" as const, title: "Demo owner", detail: "Dashboard, analytics and settings", Icon: LayoutDashboard },
    { role: "staff" as const, title: "Demo staff", detail: "The counter screen", Icon: MonitorSmartphone },
  ]
  return (
    <section aria-labelledby="demo-accounts" className="mt-8 rounded-card bg-surface p-4">
      <h2 id="demo-accounts" className="text-label">
        Just looking? Try City Clinic
      </h2>
      <p className="mt-1 text-caption text-slate">A busy demo clinic with two months of history. Changes reset every night.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {accounts.map(({ role, title, detail, Icon }) => (
          <button
            key={role}
            type="button"
            disabled={pending !== null}
            onClick={() => {
              onStart?.()
              void start(role)
            }}
            className="group flex items-center gap-3 rounded-field bg-white p-3 text-left transition-colors hover:bg-lime disabled:opacity-70"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo group-hover:bg-ink group-hover:text-lime">
              {pending === role ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-label">{title}</span>
              <span className="block text-caption text-slate">{detail}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate group-hover:text-ink" />
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-field bg-error px-3 py-2 text-caption text-[#8A2418]">
          {error}
        </p>
      )}
    </section>
  )
}

/** A slim strip on staff screens while signed in to the demo. */
export function DemoBanner() {
  const { me } = useAuth()
  if (!me?.membership?.isDemo) return null
  return (
    <div className="bg-ink px-4 py-2 text-center text-caption text-white">
      You&rsquo;re exploring the <span className="font-semibold text-lime">City Clinic demo</span>. Customers here are simulated, and
      every change resets overnight.
    </div>
  )
}
