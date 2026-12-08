"use client"

import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useAuth } from "@/components/auth/auth-provider"
import { AuthCard } from "@/components/auth/auth-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, errorMessage } from "@/lib/api-client"
import { homeFor } from "@/lib/auth-routing"
import { supabase } from "@/lib/supabase"

/** Opened from the "set a new password" email; the link signs the person in for this one step. */
export default function ResetPasswordPage() {
  const { status } = useAuth()
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError("Use at least 8 characters.")
    setBusy(true)
    const { error: updateError } = (await supabase()?.auth.updateUser({ password })) ?? { error: null }
    if (updateError) {
      setBusy(false)
      return setError(updateError.message)
    }
    try {
      router.replace(homeFor(await api.account.me()))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  if (status === "loading") return <AuthCard title="Checking your link…" />
  if (status === "signed_out") {
    return (
      <AuthCard title="This link has expired" sub="Ask for a new one from the log-in page.">
        <Link href="/login" className="font-semibold text-indigo hover:underline">
          Back to log in
        </Link>
      </AuthCard>
    )
  }
  return (
    <AuthCard title="Set a new password">
      <form onSubmit={save} className="space-y-5">
        <div>
          <Label htmlFor="new-password" className="text-label">
            New password
          </Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="mt-2 h-11 rounded-field border-mist bg-white"
          />
        </div>
        {error && (
          <p role="alert" className="rounded-field bg-error px-4 py-3 text-label font-normal text-[#8A2418]">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" size="md44" disabled={busy} className="w-full">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Save and continue
        </Button>
      </form>
    </AuthCard>
  )
}
