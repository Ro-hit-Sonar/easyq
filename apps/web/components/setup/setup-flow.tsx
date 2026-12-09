"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type BusinessKind, OnboardingBody, type OnboardingResponse, type Settings } from "@easyq/contracts"
import { ArrowRight, Check, Copy, Download, Info, Loader2, Plus, X } from "lucide-react"
import type { z } from "zod"
import { useAuth } from "@/components/auth/auth-provider"
import { GoogleButton } from "@/components/auth/google-button"
import { EasyQMark } from "@/components/easyq-logo"
import { useOrigin, useQr } from "@/hooks/use-qr"
import { api, errorMessage } from "@/lib/api-client"
import { homeFor } from "@/lib/auth-routing"
import { supabase } from "@/lib/supabase"
import { posterFileName, renderPoster, saveDataUrl } from "@/lib/poster"
import { cn } from "@/lib/utils"

const STEPS = ["Create account", "Your business", "Services and counters", "Invite your team", "Go live"]
const KINDS: { value: BusinessKind; label: string }[] = [
  { value: "clinic", label: "Clinic" },
  { value: "bank", label: "Bank" },
  { value: "government", label: "Government office" },
  { value: "salon", label: "Salon" },
  { value: "restaurant", label: "Restaurant" },
  { value: "other", label: "Other" },
]
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const HOURS: { label: string; value: Settings["openingHours"] }[] = [
  { label: "Mon to Sat · 9:00 am to 6:00 pm", value: range(1, 6).map((day) => ({ day, open: "09:00", close: "18:00" })) },
  { label: "Mon to Fri · 9:00 am to 5:00 pm", value: range(1, 5).map((day) => ({ day, open: "09:00", close: "17:00" })) },
  { label: "Every day · 10:00 am to 8:00 pm", value: range(0, 6).map((day) => ({ day, open: "10:00", close: "20:00" })) },
  { label: "I’ll set them later in Settings", value: [] },
]

interface Draft {
  businessName: string
  kind: BusinessKind
  address: string
  hours: number
  queues: { name: string; serviceMinutes: number }[]
  counters: { name: string; queues: number[] }[]
  invites: { email: string; role: "manager" | "staff" }[]
}

const START: Draft = {
  businessName: "",
  kind: "clinic",
  address: "",
  hours: 0,
  queues: [{ name: "", serviceMinutes: 5 }],
  counters: [{ name: "Counter 1", queues: [0] }],
  invites: [{ email: "", role: "staff" }],
}

const toBody = (d: Draft): z.input<typeof OnboardingBody> => ({
  businessName: d.businessName,
  kind: d.kind,
  address: d.address,
  openingHours: HOURS[d.hours]!.value,
  queues: d.queues,
  counters: d.counters,
  invites: d.invites.filter((i) => i.email.trim() !== ""),
})

/** Setup 1 to 5 from the Onboarding frames. Steps 2–4 are sent together when the invites go out. */
export function SetupFlow() {
  const router = useRouter()
  const { status, me, refreshMe } = useAuth()
  const [step, setStep] = useState(0)
  const [account, setAccount] = useState<Account>({ name: "", email: "", password: "" })
  const [draft, setDraft] = useState<Draft>(START)
  const [isDemo, setIsDemo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<z.output<typeof OnboardingResponse> | null>(null)
  const isOwner = me?.membership?.role === "owner"
  // Arriving from an invite link: after creating the account, go back to accept it.
  const inviteToken = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("invite")

  // Step 1 is the account: signed-in people skip it. Staff and managers can't run setup.
  useEffect(() => {
    if (status !== "signed_in" || !me) return
    if (inviteToken && !me.membership) return router.replace(`/invite/${inviteToken}`)
    if (me.membership && me.membership.role !== "owner") return router.replace(homeFor(me))
    setStep((s) => (s === 0 ? 1 : s))
  }, [status, me, inviteToken, router])

  // An owner re-running setup starts from what the business already has (name, type, address).
  useEffect(() => {
    if (!isOwner) return
    Promise.all([api.business.get(), api.counters.list()])
      .then(([{ business }, { counters }]) => {
        setIsDemo(business.isDemo)
        // New counters are numbered after the ones the business already has.
        setDraft((d) => ({
          ...d,
          businessName: business.name,
          kind: business.kind,
          address: business.address,
          counters: d.counters.map((c, i) => ({ ...c, name: `Counter ${counters.length + i + 1}` })),
        }))
      })
      .catch(() => undefined)
  }, [isOwner])

  /** Checks the current step with the shared schema before moving on. */
  const check = (): string | null => {
    const parsed = OnboardingBody.safeParse(toBody(draft))
    if (parsed.success) return null
    const scope = step === 1 ? ["businessName", "kind", "address"] : step === 2 ? ["queues", "counters"] : ["invites"]
    const issue = parsed.error.issues.find((i) => scope.includes(String(i.path[0])))
    return issue ? issue.message : null
  }

  /** Step 1: create the Supabase account. With email confirmation off this signs them straight in. */
  const createAccount = async () => {
    const client = supabase()
    if (!client) return setError("Sign-up isn't set up on this site yet.")
    if (!account.name.trim()) return setError("Add your full name")
    if (!/^\S+@\S+\.\S+$/.test(account.email.trim())) return setError("Check the email address")
    if (account.password.length < 8) return setError("Use at least 8 characters for the password")
    setSending(true)
    const { data, error: signUpError } = await client.auth.signUp({
      email: account.email.trim(),
      password: account.password,
      options: { data: { full_name: account.name.trim() } },
    })
    setSending(false)
    if (signUpError) {
      return setError(
        /registered|exists/i.test(signUpError.message) ? "There's already an account with this email. Log in instead." : signUpError.message,
      )
    }
    if (!data.session) return setError("Check your inbox to confirm your email, then log in to continue setup.")
    if (inviteToken) return router.replace(`/invite/${inviteToken}`)
    setStep(1)
  }

  const next = async () => {
    setError(null)
    if (step === 0) return createAccount()
    if (step === 4) return router.push("/dashboard")
    const problem = check()
    if (problem) return setError(problem)
    if (step < 3) return setStep(step + 1)
    setSending(true)
    try {
      setResult(await api.business.onboarding(toBody(draft)))
      await refreshMe()
      setStep(4)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSending(false)
    }
  }

  const nextLabel = ["Create account", "Continue", "Continue", "Send invites", "Go to dashboard"][step]!

  return (
    <div className="flex min-h-screen flex-wrap gap-4 bg-surface p-4 text-ink">
      <aside className="flex max-w-[520px] flex-[1_1_360px] flex-col gap-9 rounded-bento bg-graphite p-8 text-white">
        <Link href="/" className="flex items-center gap-2.5 text-[1.375rem] font-semibold tracking-[-0.03em]">
          <EasyQMark className="h-[30px] w-[30px] text-white" strokeWidth={3.4} dot="lime" /> easyQ
        </Link>
        <div className="flex flex-col gap-2.5">
          <h1 className="text-[2.125rem] font-medium leading-[1.1] tracking-[-0.02em]">Get your queue live</h1>
          <p className="text-base text-[#B9BDC7]">Five short steps. Change anything later in Settings.</p>
        </div>
        <ol className="flex flex-col gap-1.5">
          {STEPS.map((label, i) => {
            const state = i < step ? "done" : i === step ? "current" : "future"
            return (
              <li
                key={label}
                aria-current={state === "current" ? "step" : undefined}
                className={cn("flex items-center gap-3.5 rounded-2xl px-3 py-2.5", state === "current" && "bg-[#2C2F37]")}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[0.875rem] font-bold",
                    state === "done" ? "bg-lime text-ink" : state === "current" ? "bg-white text-ink" : "bg-[#3A3D46] text-[#B9BDC7]",
                  )}
                >
                  {state === "done" ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className={cn("text-base", state === "current" && "font-semibold", state === "future" && "text-[#B9BDC7]")}>{label}</span>
              </li>
            )
          })}
        </ol>
        <div className="photo-hero mt-auto hidden min-h-[160px] rounded-card bg-cover sm:block" style={{ backgroundPosition: "center 62%" }} aria-hidden="true" />
      </aside>

      <main className="flex flex-[999_1_560px] flex-col gap-6 rounded-bento bg-white px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <span className="text-[0.875rem] font-semibold text-slate">Step {step + 1} of 5</span>
          <span className="flex gap-1" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s} className={cn("h-1.5 w-7 rounded-full", i <= step ? "bg-ink" : "bg-mist")} />
            ))}
          </span>
        </div>

        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-center gap-[22px]">
          {step === 0 && (status === "loading" ? <Loader2 className="h-5 w-5 animate-spin text-slate" aria-label="Loading" /> : <AccountStep account={account} setAccount={setAccount} next={inviteToken ? `/invite/${inviteToken}` : "/setup"} onError={setError} />)}
          {step === 1 && <BusinessStep draft={draft} setDraft={setDraft} isDemo={isDemo} />}
          {step === 2 && <ServicesStep draft={draft} setDraft={setDraft} />}
          {step === 3 && <InviteStep draft={draft} setDraft={setDraft} />}
          {step === 4 && result && <LiveStep result={result} />}
          {error && (
            <p className="rounded-field bg-error px-4 py-3 text-[0.9375rem] text-[#8A2418]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => (setError(null), setStep(step - 1))}
            className={cn("h-[54px] rounded-full bg-surface px-6 text-base font-semibold", (step <= 1 || step === 4) && "invisible")}
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => void next()}
            disabled={sending}
            className="flex h-[54px] items-center gap-2.5 rounded-full bg-lime pl-6 pr-2.5 text-base font-semibold disabled:opacity-60"
          >
            {nextLabel}
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            </span>
          </button>
        </div>
      </main>
    </div>
  )
}

type StepProps = { draft: Draft; setDraft: (update: (d: Draft) => Draft) => void }
type Account = { name: string; email: string; password: string }

const inputClass = "h-[52px] w-full rounded-field bg-[#F4F4F4] px-4 text-base outline-none focus:bg-white focus:ring-2 focus:ring-indigo"

function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 className="text-[2.25rem] font-medium leading-[1.1] tracking-[-0.02em]">{title}</h2>
      <p className="text-base text-slate">{sub}</p>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2 text-[0.875rem] font-semibold">
      {label}
      {children}
    </label>
  )
}

function AccountStep({
  account,
  setAccount,
  next,
  onError,
}: {
  account: Account
  setAccount: (update: (a: Account) => Account) => void
  next: string
  onError: (message: string) => void
}) {
  return (
    <>
      <Heading title="Create your account" sub="Free for your first queue. No card needed." />
      <GoogleButton next={next} onError={onError} className="h-[52px]" />
      <div className="flex items-center gap-3 text-[0.875rem] text-slate">
        <span className="h-px flex-1 bg-mist" /> or with email <span className="h-px flex-1 bg-mist" />
      </div>
      <Field label="Full name">
        <input className={inputClass} value={account.name} autoComplete="name" maxLength={80} placeholder="e.g. Neha Arora" onChange={(e) => setAccount((a) => ({ ...a, name: e.target.value }))} />
      </Field>
      <Field label="Work email">
        <input className={inputClass} type="email" value={account.email} autoComplete="email" placeholder="e.g. neha@cityclinic.in" onChange={(e) => setAccount((a) => ({ ...a, email: e.target.value }))} />
      </Field>
      <Field label="Password">
        <input className={inputClass} type="password" value={account.password} autoComplete="new-password" placeholder="At least 8 characters" onChange={(e) => setAccount((a) => ({ ...a, password: e.target.value }))} />
      </Field>
      <p className="text-[0.9375rem] text-slate">
        Already have an account?{" "}
        <Link href="/login?next=/setup" className="font-semibold text-ink underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </>
  )
}

function BusinessStep({ draft, setDraft, isDemo }: StepProps & { isDemo: boolean }) {
  return (
    <>
      <Heading title="Tell us about your place" sub="Customers see this when they scan your QR code." />
      <Field label="Business name">
        <input className={inputClass} value={draft.businessName} maxLength={80} placeholder="e.g. City Clinic" onChange={(e) => setDraft((d) => ({ ...d, businessName: e.target.value }))} />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="text-[0.875rem] font-semibold" id="kind-label">
          Type of business
        </span>
        <div role="radiogroup" aria-labelledby="kind-label" className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              role="radio"
              aria-checked={draft.kind === k.value}
              onClick={() => setDraft((d) => ({ ...d, kind: k.value }))}
              className={cn("h-[42px] rounded-full px-4 text-[0.9375rem] font-medium", draft.kind === k.value ? "bg-ink text-white" : "bg-surface")}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>
      <Field label="Address">
        <input className={inputClass} value={draft.address} maxLength={160} placeholder="e.g. 12 MG Road, Pune" onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))} />
      </Field>
      <Field label="Opening hours">
        <select className={inputClass} value={draft.hours} onChange={(e) => setDraft((d) => ({ ...d, hours: Number(e.target.value) }))}>
          {HOURS.map((h, i) => (
            <option key={h.label} value={i}>
              {h.label}
            </option>
          ))}
        </select>
      </Field>
      {isDemo && (
        <p className="flex gap-2.5 rounded-2xl bg-indigo-100 px-4 py-3.5 text-[0.875rem] leading-[1.4] text-[#1E2A8A]">
          <Info className="mt-0.5 h-[18px] w-[18px] shrink-0" />
          You’re signed in to the demo business, so the services you add join the demo ones.
        </p>
      )}
    </>
  )
}

function ServicesStep({ draft, setDraft }: StepProps) {
  const setQueue = (i: number, patch: Partial<Draft["queues"][number]>) =>
    setDraft((d) => ({ ...d, queues: d.queues.map((q, j) => (j === i ? { ...q, ...patch } : q)) }))
  const removeQueue = (i: number) =>
    setDraft((d) => ({
      ...d,
      queues: d.queues.filter((_, j) => j !== i),
      // Shift counters' service indexes past the removed one.
      counters: d.counters.map((c) => ({ ...c, queues: c.queues.filter((q) => q !== i).map((q) => (q > i ? q - 1 : q)) })),
    }))
  const toggle = (ci: number, qi: number) =>
    setDraft((d) => ({
      ...d,
      counters: d.counters.map((c, j) =>
        j === ci ? { ...c, queues: c.queues.includes(qi) ? c.queues.filter((q) => q !== qi) : [...c.queues, qi].sort() } : c,
      ),
    }))

  return (
    <>
      <Heading title="Services and counters" sub="Each service gets its own queue and ticket letter." />
      <div className="flex flex-col gap-2">
        <span className="text-[0.875rem] font-semibold">Services</span>
        {draft.queues.map((q, i) => (
          <div key={i} className="flex h-14 items-center gap-3 rounded-2xl bg-[#F4F4F4] px-3">
            <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-graphite text-[0.9375rem] font-bold text-lime">
              {LETTERS[i]}
            </span>
            <input
              aria-label={`Service ${LETTERS[i]} name`}
              value={q.name}
              maxLength={60}
              placeholder={["General consultation", "Lab tests", "Pharmacy"][i] ?? "Service name"}
              onChange={(e) => setQueue(i, { name: e.target.value })}
              className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none"
            />
            <label className="flex items-center gap-1 text-[0.8125rem] text-slate">
              ~
              <input
                type="number"
                min={1}
                max={120}
                aria-label={`Minutes per customer for service ${LETTERS[i]}`}
                value={q.serviceMinutes}
                onChange={(e) => setQueue(i, { serviceMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 1)) })}
                className="w-12 rounded-lg bg-white px-1.5 py-1 text-center text-ink"
              />
              min each
            </label>
            {draft.queues.length > 1 && (
              <button type="button" aria-label={`Remove service ${LETTERS[i]}`} onClick={() => removeQueue(i)} className="text-slate hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {draft.queues.length < 26 && (
          <button
            type="button"
            onClick={() => setDraft((d) => ({ ...d, queues: [...d.queues, { name: "", serviceMinutes: 5 }] }))}
            className="flex h-12 items-center gap-2 rounded-2xl border border-dashed border-[#A0A3AA] px-3.5 text-[0.9375rem] font-semibold text-[#3A3E46]"
          >
            <Plus className="h-4 w-4" /> Add a service
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[0.875rem] font-semibold">Counters · tap the letters each one calls from</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {draft.counters.map((c, ci) => (
            <div key={ci} className="flex flex-col gap-2 rounded-2xl bg-[#F4F4F4] p-3.5">
              <div className="flex items-center gap-1">
                <input
                  aria-label={`Counter ${ci + 1} name`}
                  value={c.name}
                  maxLength={40}
                  onChange={(e) => setDraft((d) => ({ ...d, counters: d.counters.map((x, j) => (j === ci ? { ...x, name: e.target.value } : x)) }))}
                  className="min-w-0 flex-1 bg-transparent text-[0.9375rem] font-semibold outline-none"
                />
                {draft.counters.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${c.name}`}
                    onClick={() => setDraft((d) => ({ ...d, counters: d.counters.filter((_, j) => j !== ci) }))}
                    className="text-slate hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {draft.queues.map((_, qi) => {
                  const on = c.queues.includes(qi)
                  return (
                    <button
                      key={qi}
                      type="button"
                      aria-pressed={on}
                      aria-label={`${c.name} calls from service ${LETTERS[qi]}`}
                      onClick={() => toggle(ci, qi)}
                      className={cn("h-7 w-7 rounded-lg text-xs font-bold", on ? "bg-ink text-lime" : "bg-white text-slate")}
                    >
                      {LETTERS[qi]}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setDraft((d) => {
                const last = Number(d.counters.at(-1)?.name.match(/(\d+)$/)?.[1] ?? d.counters.length)
                return { ...d, counters: [...d.counters, { name: `Counter ${last + 1}`, queues: [0] }] }
              })
            }
            className="flex min-h-[86px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[#A0A3AA] text-[0.875rem] font-semibold text-[#3A3E46]"
          >
            <Plus className="h-4 w-4" /> Counter
          </button>
        </div>
      </div>
    </>
  )
}

function InviteStep({ draft, setDraft }: StepProps) {
  const setInvite = (i: number, patch: Partial<Draft["invites"][number]>) =>
    setDraft((d) => ({ ...d, invites: d.invites.map((x, j) => (j === i ? { ...x, ...patch } : x)) }))
  return (
    <>
      <Heading title="Invite your team" sub="Each person gets an invite link to copy from your Staff page and send them." />
      <div className="flex flex-col gap-2">
        {draft.invites.map((inv, i) => (
          <div key={i} className="flex gap-2">
            <input
              type="email"
              aria-label={`Invite ${i + 1} email`}
              value={inv.email}
              placeholder="name@business.com"
              onChange={(e) => setInvite(i, { email: e.target.value })}
              className={cn(inputClass, "flex-1")}
            />
            <select
              aria-label={`Invite ${i + 1} role`}
              value={inv.role}
              onChange={(e) => setInvite(i, { role: e.target.value as "manager" | "staff" })}
              className="h-[52px] w-[150px] shrink-0 rounded-field bg-[#F4F4F4] px-3.5 text-[0.9375rem] sm:w-[170px]"
            >
              <option value="staff">Counter staff</option>
              <option value="manager">Manager</option>
            </select>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setDraft((d) => ({ ...d, invites: [...d.invites, { email: "", role: "staff" }] }))}
          className="flex items-center gap-1.5 self-start text-[0.9375rem] font-semibold"
        >
          <Plus className="h-4 w-4" /> Add another
        </button>
      </div>
      <p className="flex gap-2.5 rounded-2xl bg-indigo-100 px-4 py-3.5 text-[0.875rem] leading-[1.4] text-[#1E2A8A]">
        <Info className="mt-0.5 h-[18px] w-[18px] shrink-0" />
        Counter staff can call and serve tickets. Managers can also edit queues and see reports. Leave the email empty to skip.
      </p>
    </>
  )
}

function LiveStep({ result }: { result: z.output<typeof OnboardingResponse> }) {
  const origin = useOrigin()
  const joinUrl = origin ? `${origin}/v/${result.business.slug}` : null
  const qr = useQr(joinUrl)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const pill = "flex h-11 items-center gap-2 rounded-full px-[18px] text-[0.9375rem] font-semibold"

  return (
    <div className="flex flex-wrap items-center justify-center gap-8">
      <div className="flex aspect-[210/297] w-[250px] flex-col items-center gap-3.5 rounded-[14px] bg-lime p-[22px] text-center">
        <span className="flex items-center gap-1.5 text-[0.9375rem] font-semibold">
          <EasyQMark className="h-[18px] w-[18px]" strokeWidth={3.6} /> easyQ
        </span>
        <p className="text-[1.375rem] font-semibold leading-[1.1]">Skip the line at {result.business.name}</p>
        <span className="w-[150px] rounded-[10px] bg-white p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr ? <img src={qr} alt="QR code for your join page" className="w-full" /> : <span className="block aspect-square animate-pulse bg-surface" />}
        </span>
        <p className="text-[0.8125rem] font-semibold">Scan to join the queue</p>
        <p className="mt-auto text-[0.6875rem]">No app needed</p>
      </div>
      <div className="flex flex-[1_1_220px] flex-col gap-3.5">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success text-[#3B4A00]">
          <Check className="h-6 w-6" />
        </span>
        <h2 className="text-[2.25rem] font-medium leading-[1.1] tracking-[-0.02em]">You’re live</h2>
        <p className="text-base leading-[1.45] text-slate">
          {result.queues.length} {result.queues.length === 1 ? "service" : "services"} and {result.counters.length}{" "}
          {result.counters.length === 1 ? "counter" : "counters"} are ready. Print the poster and put it where people line up. Your join page is{" "}
          <strong className="break-all text-ink">{joinUrl?.replace(/^https?:\/\//, "")}</strong>
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!joinUrl || busy}
            onClick={async () => {
              if (!joinUrl) return
              setBusy(true)
              try {
                saveDataUrl(await renderPoster(result.business.name, joinUrl), posterFileName(result.business.slug))
              } finally {
                setBusy(false)
              }
            }}
            className={cn(pill, "bg-ink text-white disabled:opacity-60")}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download poster
          </button>
          <Link href="/dashboard/printables" className={cn(pill, "bg-surface")}>
            Table stand
          </Link>
          <button
            type="button"
            disabled={!joinUrl}
            onClick={() => {
              if (!joinUrl) return
              void navigator.clipboard.writeText(joinUrl)
              setCopied(true)
            }}
            className={cn(pill, "bg-surface")}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </div>
    </div>
  )
}
