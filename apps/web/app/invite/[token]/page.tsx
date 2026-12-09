"use client"

import type { InvitePreviewResponse } from "@easyq/contracts"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import type { z } from "zod"
import { AuthCard } from "@/components/auth/auth-card"
import { useAuth } from "@/components/auth/auth-provider"
import { Button } from "@/components/ui/button"
import { api, errorMessage } from "@/lib/api-client"
import { homeFor } from "@/lib/auth-routing"

const ROLE = { owner: "an owner", manager: "a manager", staff: "counter staff" } as const

/**
 * The link an owner copies from the Staff page. The person signs in (or creates an
 * account) and joins the business with the role they were invited as.
 */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const { status, me, refreshMe, signOut } = useAuth()
  const [invite, setInvite] = useState<z.output<typeof InvitePreviewResponse>["invite"] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const here = `/invite/${token}`

  useEffect(() => {
    api.public
      .getInvite(token)
      .then((r) => setInvite(r.invite))
      .catch((e) => setError(errorMessage(e)))
  }, [token])

  const accept = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.account.acceptInvite(token)
      router.replace(homeFor(await refreshMe()))
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  if (error && !invite) {
    return (
      <AuthCard title="This invite can't be used" sub={error}>
        <Link href="/login" className="font-semibold text-indigo hover:underline">
          Go to log in
        </Link>
      </AuthCard>
    )
  }
  if (!invite || status === "loading") {
    return (
      <AuthCard title="Opening your invite…">
        <Loader2 className="h-5 w-5 animate-spin text-slate" aria-label="Loading" />
      </AuthCard>
    )
  }

  const sub = (
    <>
      You’ve been invited to <strong className="text-ink">{invite.businessName}</strong> as {ROLE[invite.role]}.
    </>
  )

  if (status === "signed_out") {
    return (
      <AuthCard title={`Join ${invite.businessName}`} sub={sub}>
        <p className="text-body text-slate">Log in or create an account to accept. Use {invite.email} if you can.</p>
        <div className="mt-6 flex flex-col gap-3">
          <Button asChild variant="primary" size="md44">
            <Link href={`/login?next=${encodeURIComponent(here)}`}>Log in to accept</Link>
          </Button>
          <Button asChild variant="secondaryPill" size="md44">
            <Link href={`/setup?invite=${encodeURIComponent(token)}`}>Create an account</Link>
          </Button>
        </div>
      </AuthCard>
    )
  }

  if (me?.membership) {
    return (
      <AuthCard
        title="You’re already on a team"
        sub={`${me.user.email} belongs to ${me.membership.businessName}. One account works for one business.`}
      >
        <div className="flex flex-col gap-3">
          <Button asChild variant="primary" size="md44">
            <Link href={homeFor(me)}>Go to {me.membership.businessName}</Link>
          </Button>
          <Button variant="secondaryPill" size="md44" onClick={() => void signOut()}>
            Use a different account
          </Button>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard title={`Join ${invite.businessName}`} sub={sub}>
      <p className="text-body text-slate">Signed in as {me?.user.email}.</p>
      {error && (
        <p role="alert" className="mt-4 rounded-field bg-error px-4 py-3 text-label font-normal text-[#8A2418]">
          {error}
        </p>
      )}
      <Button variant="primary" size="md44" disabled={busy || !me} onClick={() => void accept()} className="mt-6 w-full">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Accept and open the counter
      </Button>
    </AuthCard>
  )
}
