"use client"

import { Loader2 } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import { homeFor, rolesFor } from "@/lib/auth-routing"
import { useAuth } from "./auth-provider"

/**
 * Guards the staff screens in the browser: signed out → /login, no business → /setup,
 * a role that can't open this screen → its own home. The API enforces the same rules;
 * this only keeps people off screens that would show nothing but errors.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status, me } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const membership = me?.membership
  const allowed = membership ? rolesFor(pathname).includes(membership.role) : false

  useEffect(() => {
    if (status === "signed_out") router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    else if (me && !allowed) router.replace(homeFor(me))
  }, [status, me, allowed, pathname, router])

  if (status === "signed_in" && me && allowed) return <>{children}</>
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface text-slate" role="status" aria-label="Loading">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  )
}
