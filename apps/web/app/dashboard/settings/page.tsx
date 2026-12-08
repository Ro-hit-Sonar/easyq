"use client"

import { useEffect, useState } from "react"
import type { BusinessKind, Settings } from "@easyq/contracts"
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react"
import Link from "next/link"
import { AdminMain, LoadState, PageTitle, Panel } from "@/components/admin/kit"
import { AppHeader } from "@/components/app-header"
import { useLive } from "@/hooks/use-live"
import { useToast } from "@/hooks/use-toast"
import { api, errorMessage } from "@/lib/api-client"
import { ordinal } from "@/lib/customer-format"
import { cn } from "@/lib/utils"

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
/** Display order Monday→Sunday mapped to the contract's 0 = Sunday … 6 = Saturday. */
const DAY_NUMBER = [1, 2, 3, 4, 5, 6, 0]
const KINDS: { value: BusinessKind; label: string }[] = [
  { value: "clinic", label: "Clinic" },
  { value: "bank", label: "Bank" },
  { value: "government", label: "Government office" },
  { value: "salon", label: "Salon" },
  { value: "restaurant", label: "Restaurant" },
  { value: "other", label: "Other" },
]

interface Draft {
  name: string
  kind: BusinessKind
  address: string
  settings: Settings
}

export default function SettingsPage() {
  const { data, connection, replace } = useLive(() => api.business.get(), 60_000)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()

  // Start editing from the first load; later polls don't overwrite unsaved changes.
  useEffect(() => {
    if (data && !draft) setDraft({ name: data.business.name, kind: data.business.kind, address: data.business.address, settings: data.settings })
  }, [data, draft])

  const dirty =
    data !== null &&
    draft !== null &&
    JSON.stringify(draft) !==
      JSON.stringify({ name: data.business.name, kind: data.business.kind, address: data.business.address, settings: data.settings })

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((d) => (d ? { ...d, settings: { ...d.settings, [key]: value } } : d))

  const save = async () => {
    if (!draft || !data) return
    setSaving(true)
    setError(null)
    try {
      const [{ settings }, { business }] = await Promise.all([
        api.business.updateSettings(draft.settings),
        api.business.update({ name: draft.name, kind: draft.kind, address: draft.address }),
      ])
      replace({ ...data, business, settings })
      setDraft({ name: business.name, kind: business.kind, address: business.address, settings })
      toast({ title: "Settings saved", description: "Customers see the changes right away." })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AppHeader active="Settings" />
      <AdminMain>
        <PageTitle
          aside={
            draft && (
              <div className="flex items-center gap-2">
                {dirty && (
                  <button
                    type="button"
                    onClick={() => data && setDraft({ name: data.business.name, kind: data.business.kind, address: data.business.address, settings: data.settings })}
                    className="h-12 rounded-full bg-white px-5 text-[0.9375rem] font-semibold"
                  >
                    Discard
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={!dirty || saving}
                  className="flex h-12 items-center gap-2 rounded-full bg-lime px-5 text-[0.9375rem] font-semibold disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  {dirty ? "Save changes" : "Saved"}
                </button>
              </div>
            )
          }
        >
          Settings
        </PageTitle>

        {error && (
          <p className="mb-4 rounded-card bg-error px-5 py-4 text-[0.9375rem] text-[#8A2418]" role="alert">
            {error}
          </p>
        )}

        {!data || !draft ? (
          <LoadState connection={connection} label="your settings" />
        ) : (
          <div className="grid items-start gap-3 lg:grid-cols-2">
            <Panel>
              <h2 className="mb-2 text-xl font-semibold">Queue rules</h2>
              <Row label="Hold time when called" help="How long we wait before calling the next person">
                <Choice
                  label="Hold time"
                  value={draft.settings.holdTimeSeconds}
                  onChange={(v) => set("holdTimeSeconds", v)}
                  options={[60, 120, 180, 300, 600].map((s) => [s, `${s / 60} min`])}
                />
              </Row>
              <Row label="Send “almost your turn”" help="When the customer reaches this position">
                <Choice
                  label="Almost your turn position"
                  value={draft.settings.almostTurnPosition}
                  onChange={(v) => set("almostTurnPosition", v)}
                  options={[1, 2, 3, 4, 5].map((n) => [n, `${ordinal(n)} in line`])}
                />
              </Row>
              <Row label="Let customers move back" help="Swap places if they need more time">
                <Choice
                  label="Move back places"
                  value={draft.settings.moveBackPlaces}
                  onChange={(v) => set("moveBackPlaces", v)}
                  options={[1, 2, 3, 5].map((n) => [n, `Up to ${n} ${n === 1 ? "place" : "places"}`])}
                />
              </Row>
              <Row label="Max people per queue" help="Joining closes when the queue is full">
                <Choice
                  label="Max people per queue"
                  value={draft.settings.maxQueueSize ?? 0}
                  onChange={(v) => set("maxQueueSize", v === 0 ? null : v)}
                  options={[[0, "No limit"], ...[20, 40, 60, 100, 200].map((n) => [n, String(n)] as [number, string])]}
                />
              </Row>
              <Row label="Target wait" help="The overview compares the average wait with this">
                <Choice
                  label="Target wait"
                  value={draft.settings.targetWaitMinutes}
                  onChange={(v) => set("targetWaitMinutes", v)}
                  options={[5, 10, 15, 20, 30, 45, 60].map((n) => [n, `${n} min`])}
                />
              </Row>
            </Panel>

            <Panel>
              <h2 className="mb-2 text-xl font-semibold">Notifications</h2>
              <Row label="Web push alerts" help="Almost your turn and your turn, for customers who allow them">
                <Toggle label="Web push alerts" on={draft.settings.pushAlerts} onChange={(v) => set("pushAlerts", v)} />
              </Row>
              <Row label="Sound on counter screen" help="Chime when a customer checks in">
                <Toggle label="Sound on counter screen" on={draft.settings.counterSound} onChange={(v) => set("counterSound", v)} />
              </Row>
              <p className="border-t border-surface pt-3 text-[0.8125rem] text-slate">
                Every customer also sees their place update live on their ticket page. easyQ doesn’t send SMS or WhatsApp.
              </p>
            </Panel>

            <Panel className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold">Join page</h2>
              <Field label="Business name">
                <input className={input} value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Type of business">
                  <select className={input} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as BusinessKind })}>
                    {KINDS.map((k) => (
                      <option key={k.value} value={k.value}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Address">
                  <input className={input} value={draft.address} maxLength={160} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
                </Field>
              </div>
              <Field label="Welcome message" hint={`${draft.settings.welcomeMessage.length}/280`}>
                <textarea
                  className={cn(input, "h-auto min-h-[88px] py-3.5 leading-[1.4]")}
                  value={draft.settings.welcomeMessage}
                  maxLength={280}
                  onChange={(e) => set("welcomeMessage", e.target.value)}
                  placeholder="Welcome! Keep this page open, it updates when it’s your turn."
                />
              </Field>
              <LinkBox label="Join link" path={`/v/${data.business.slug}`} />
              <LinkBox label="TV display link" path={`/display/${data.business.id}?key=${data.displayKey}`} open />
              <Link href="/dashboard/printables" className="text-[0.9375rem] font-semibold underline underline-offset-4">
                Posters and signs to print
              </Link>
            </Panel>

            <Panel>
              <h2 className="mb-2 text-xl font-semibold">Opening hours</h2>
              {DAYS.map((label, i) => (
                <HoursRow
                  key={label}
                  label={label}
                  day={DAY_NUMBER[i]!}
                  hours={draft.settings.openingHours}
                  onChange={(hours) => set("openingHours", hours)}
                />
              ))}
              <p className="border-t border-surface pt-3 text-[0.8125rem] text-slate">
                A closed queue shows customers when it opens next. Opening and closing queues stays manual for now.
              </p>
            </Panel>
          </div>
        )}
      </AdminMain>
    </div>
  )
}

const input = "h-[50px] w-full rounded-field bg-[#F4F4F4] px-4 text-[0.9375rem] outline-none focus:bg-white focus:ring-2 focus:ring-indigo"

function Row({ label, help, children }: { label: string; help: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-surface py-3">
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-semibold">{label}</p>
        <p className="text-[0.8125rem] text-slate">{help}</p>
      </div>
      {children}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2 text-[0.875rem] font-semibold">
      <span className="flex justify-between">
        {label}
        {hint && <span className="font-normal text-slate">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

/** The frame's grey value chip, as a select. */
function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: number
  options: [number, string][]
  onChange: (value: number) => void
}) {
  const list = options.some(([v]) => v === value) ? options : [...options, [value, String(value)] as [number, string]]
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="shrink-0 cursor-pointer rounded-xl bg-surface px-3.5 py-2 text-[0.9375rem] font-semibold"
    >
      {list.map(([v, text]) => (
        <option key={v} value={v}>
          {text}
        </option>
      ))}
    </select>
  )
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn("relative h-[26px] w-11 shrink-0 rounded-full transition-colors", on ? "bg-ink" : "bg-mist")}
    >
      <span className={cn("absolute top-[3px] h-5 w-5 rounded-full transition-all", on ? "left-[21px] bg-lime" : "left-[3px] bg-white")} />
    </button>
  )
}

function LinkBox({ label, path, open }: { label: string; path: string; open?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [origin, setOrigin] = useState("")
  useEffect(() => setOrigin(window.location.origin), [])
  const url = `${origin}${path}`
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[0.875rem] font-semibold">{label}</span>
      <div className="flex h-[50px] items-center gap-2 rounded-field bg-[#F4F4F4] pl-4 pr-2">
        <span className="min-w-0 flex-1 truncate text-[0.9375rem]">{url.replace(/^https?:\/\//, "")}</span>
        {open && (
          <a href={path} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-[10px] bg-white px-3 py-1.5 text-[0.8125rem] font-semibold">
            <ExternalLink className="h-3.5 w-3.5" /> Open
          </a>
        )}
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(url)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
          className="flex items-center gap-1 rounded-[10px] bg-white px-3 py-1.5 text-[0.8125rem] font-semibold"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  )
}

function HoursRow({
  label,
  day,
  hours,
  onChange,
}: {
  label: string
  day: number
  hours: Settings["openingHours"]
  onChange: (hours: Settings["openingHours"]) => void
}) {
  const entry = hours.find((h) => h.day === day)
  const others = hours.filter((h) => h.day !== day)
  const update = (open: string, close: string) => onChange([...others, { day, open, close }].sort((a, b) => a.day - b.day))
  const time = "h-9 rounded-[10px] bg-surface px-2 text-[0.875rem]"
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface py-2 text-[0.9375rem]">
      <span className="w-28 font-semibold">{label}</span>
      <span className="flex items-center gap-2">
        {entry ? (
          <>
            <input type="time" aria-label={`${label} opens`} value={entry.open} onChange={(e) => update(e.target.value, entry.close)} className={time} />
            <span className="text-slate">to</span>
            <input type="time" aria-label={`${label} closes`} value={entry.close} onChange={(e) => update(entry.open, e.target.value)} className={time} />
          </>
        ) : (
          <span className="text-[#8A2418]">Closed</span>
        )}
        <Toggle label={`${label} open`} on={entry !== undefined} onChange={(on) => (on ? update("09:00", "18:00") : onChange(others))} />
      </span>
    </div>
  )
}
