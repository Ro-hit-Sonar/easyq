"use client"

import { useState } from "react"
import type { Counter, QueueWithTickets } from "@easyq/contracts"
import { Loader2, Plus, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAuth } from "@/components/auth/auth-provider"
import { useLive } from "@/hooks/use-live"
import { useToast } from "@/hooks/use-toast"
import { api, errorMessage } from "@/lib/api-client"
import { businessTopic } from "@/lib/realtime"
import { cn } from "@/lib/utils"
import { Pill } from "./kit"

/** The Counters grid under the queues table (AdminQueues frame), with add and delete. */
export function CountersSection({
  counters,
  queues,
  onChanged,
}: {
  counters: Counter[]
  queues: QueueWithTickets[]
  onChanged: () => Promise<void>
}) {
  // Status, staff and who is being served come from the overview's live counters (computed in core).
  const businessId = useAuth().me?.membership?.businessId
  const live = useLive(
    () => api.insights.overview({ range: "today" }).then((r) => r.overview.liveCounters),
    5_000,
    [],
    businessId ? [businessTopic(businessId)] : [],
  )
  const [adding, setAdding] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)
  const { toast } = useToast()

  const remove = async (c: Counter) => {
    try {
      await api.counters.remove(c.id)
      toast({ title: `${c.name} removed` })
    } catch (e) {
      toast({ title: "Couldn’t remove the counter", description: errorMessage(e), variant: "destructive" })
    } finally {
      setConfirm(null)
      await Promise.all([onChanged(), live.refresh()])
    }
  }

  const letters = (c: Counter) =>
    c.queueIds
      .map((id) => queues.find((q) => q.id === id)?.prefix)
      .filter(Boolean)
      .join(", ") || "No services"

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-medium">Counters</h2>
        <button
          type="button"
          onClick={() => setAdding(true)}
          disabled={queues.length === 0}
          className="flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[0.9375rem] font-semibold disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Add counter
        </button>
      </div>
      {counters.length === 0 ? (
        <p className="mt-4 rounded-card bg-white px-6 py-10 text-center text-slate">
          No counters yet. Add one for each desk or window that calls customers.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {counters.map((c) => {
            const state = live.data?.find((l) => l.counterId === c.id)
            return (
              <article key={c.id} className="flex flex-col gap-2 rounded-card bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">{c.name}</h3>
                  {state && <Pill tone={state.status} />}
                </div>
                <p className="text-[0.9375rem]">{state?.staffName ?? "No one assigned"}</p>
                <p className="text-[0.8125rem] text-slate">
                  Serves {letters(c)}
                  {state?.nowServing && ` · now ${state.nowServing}`}
                </p>
                <div className="mt-1 flex justify-end">
                  {confirm === c.id ? (
                    <span className="flex gap-1.5">
                      <button type="button" onClick={() => void remove(c)} className="rounded-full bg-error px-3 py-1.5 text-[0.8125rem] font-semibold text-[#8A2418]">
                        Remove
                      </button>
                      <button type="button" onClick={() => setConfirm(null)} className="rounded-full px-3 py-1.5 text-[0.8125rem] text-slate">
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remove ${c.name}`}
                      onClick={() => setConfirm(c.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-slate hover:bg-error hover:text-ink"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
      <AddCounterDialog
        open={adding}
        queues={queues}
        nextName={`Counter ${counters.length + 1}`}
        onOpenChange={setAdding}
        onCreate={async (name, queueIds) => {
          await api.counters.create({ name, queueIds })
          await Promise.all([onChanged(), live.refresh()])
          toast({ title: `${name} added` })
        }}
      />
    </section>
  )
}

function AddCounterDialog({
  open,
  queues,
  nextName,
  onOpenChange,
  onCreate,
}: {
  open: boolean
  queues: QueueWithTickets[]
  nextName: string
  onOpenChange: (open: boolean) => void
  onCreate: (name: string, queueIds: string[]) => Promise<void>
}) {
  const [name, setName] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (picked.length === 0) return setError("Pick at least one service this counter calls from")
    setSaving(true)
    setError(null)
    try {
      await onCreate(name.trim() || nextName, picked)
      setName("")
      setPicked([])
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[460px] rounded-panel p-7">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[1.625rem] font-medium">Add a counter</DialogTitle>
          <DialogDescription className="text-slate">A desk or window that calls people from one or more services.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-2 text-[0.875rem] font-semibold">
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={nextName}
              maxLength={40}
              className="h-[52px] rounded-field bg-[#F4F4F4] px-4 text-base outline-none focus:bg-white focus:ring-2 focus:ring-indigo"
            />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[0.875rem] font-semibold">Calls from</legend>
            <div className="flex flex-wrap gap-2">
              {queues.map((q) => {
                const on = picked.includes(q.id)
                return (
                  <button
                    key={q.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPicked((p) => (on ? p.filter((id) => id !== q.id) : [...p, q.id]))}
                    className={cn("flex h-[42px] items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium", on ? "bg-ink text-white" : "bg-surface")}
                  >
                    <span className={cn("font-bold", on ? "text-lime" : "text-slate")}>{q.prefix}</span>
                    {q.name}
                  </button>
                )
              })}
            </div>
          </fieldset>
          {error && (
            <p className="rounded-field bg-error px-4 py-3 text-[0.875rem] text-[#8A2418]" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={saving} className="flex h-[54px] items-center justify-center gap-2 rounded-full bg-lime text-base font-semibold disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Add counter
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
