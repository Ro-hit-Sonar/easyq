"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import type { Counter, QueueWithTickets, Ticket } from "@easyq/contracts"
import { Check, ChevronDown, Keyboard, Loader2, Pause, Play } from "lucide-react"
import { AccountMenu } from "@/components/auth/account-menu"
import { useAuth } from "@/components/auth/auth-provider"
import { EasyQLogo } from "@/components/easyq-logo"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useLive } from "@/hooks/use-live"
import { useStaffLive } from "@/hooks/use-staff-live"
import { useToast } from "@/hooks/use-toast"
import { api, errorMessage } from "@/lib/api-client"
import { playChime } from "@/lib/chime"
import { cn } from "@/lib/utils"
import { type Busy, PausedPanel, ReadyPanel, ServingPanel } from "./panels"
import { ShortcutsDialog, type ShortcutAction, useCounterShortcuts } from "./shortcuts"
import { TransferDialog, type TransferTarget } from "./transfer-dialog"
import { UpNext } from "./up-next"

const COUNTER_KEY = "easyq.counter"
const queueKey = (counterId: string) => `easyq.counter.${counterId}.queue`

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Private mode: the choice just isn't remembered.
  }
}

const isWithCustomer = (t: Ticket) => t.status === "called" || t.status === "serving"

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

/** /counter: one staff member at one counter, built from the Counter frames. */
export function CounterScreen() {
  const { queues, counters, connection, refresh } = useStaffLive()
  const { toast } = useToast()
  const now = useNow()
  const searchRef = useRef<HTMLInputElement>(null)

  const [counterId, setCounterId] = useState<string | null>(null)
  const [queueId, setQueueId] = useState<string | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [calledAgainId, setCalledAgainId] = useState<string | null>(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  // Remembered choices load after mount (localStorage is browser-only).
  useEffect(() => {
    const saved = read(COUNTER_KEY)
    setCounterId(saved)
    if (saved) setQueueId(read(queueKey(saved)))
  }, [])

  const usable = counters.filter((c) => c.isActive)
  const counter: Counter | null = usable.find((c) => c.id === counterId) ?? usable[0] ?? null
  const counterQueues = counter ? queues.filter((q) => counter.queueIds.includes(q.id)) : []
  const queue: QueueWithTickets | null = counterQueues.find((q) => q.id === queueId) ?? counterQueues[0] ?? null
  const waiting = queue ? queue.tickets.filter((t) => t.status === "waiting") : []
  const next = waiting[0] ?? null

  const allTickets = useMemo(() => queues.flatMap((q) => q.tickets), [queues])
  const current: Ticket | null = counter
    ? (allTickets
        .filter((t) => isWithCustomer(t) && t.counterId === counter.id)
        .sort((a, b) => (b.calledAt ?? "").localeCompare(a.calledAt ?? ""))[0] ?? null)
    : null
  const servedByYou = counter ? allTickets.filter((t) => t.status === "served" && t.counterId === counter.id).length : 0
  const queueName = (id: string) => queues.find((q) => q.id === id)?.name ?? "Queue"

  const chooseCounter = (id: string) => {
    write(COUNTER_KEY, id)
    setCounterId(id)
    setQueueId(read(queueKey(id)))
    setCalledAgainId(null)
  }
  const chooseQueue = (id: string) => {
    if (counter) write(queueKey(counter.id), id)
    setQueueId(id)
  }

  /** Runs one counter action; on failure shows why. Always refreshes so the screen matches the server. */
  const run = async (key: Exclude<Busy, null>, fn: () => Promise<unknown>) => {
    if (busy) return
    setBusy(key)
    try {
      await fn()
    } catch (error) {
      toast({ title: "That didn’t work", description: errorMessage(error), variant: "destructive" })
    } finally {
      await refresh()
      setBusy(null)
    }
  }

  /** After finishing with someone, call the next person straight away, as the frame does. */
  const callNextIfAny = async () => {
    if (!counter || !queue || counter.isPaused || waiting.length === 0) return
    await api.queues.callNext(queue.id, { counterId: counter.id })
  }

  const actions = {
    callNext: () => counter && queue && run("call", () => api.queues.callNext(queue.id, { counterId: counter.id })),
    done: () =>
      current &&
      run("done", async () => {
        await api.tickets.markServed(current.id)
        await callNextIfAny()
      }),
    again: () =>
      current &&
      current.status === "called" &&
      run("again", async () => {
        await api.tickets.callAgain(current.id)
        setCalledAgainId(current.id)
      }),
    noShow: () =>
      current &&
      run("noshow", async () => {
        await api.tickets.markNoShow(current.id)
        await callNextIfAny()
      }),
    transfer: (target: TransferTarget) =>
      current &&
      run("transfer", async () => {
        await api.tickets.transfer(current.id, target.body)
        setTransferOpen(false)
        toast({ title: `${current.displayNumber} sent to ${target.label}` })
        await callNextIfAny()
      }),
    pause: () => counter && run("pause", () => api.counters.update(counter.id, { isPaused: !counter.isPaused })),
  }

  const transferTargets: TransferTarget[] = current
    ? [
        ...usable
          .filter((c) => c.id !== counter?.id && !c.isPaused && c.queueIds.includes(current.queueId))
          .map((c) => {
            const withThem = allTickets.find((t) => isWithCustomer(t) && t.counterId === c.id)
            return {
              key: `counter-${c.id}`,
              label: c.name,
              detail: `${queueName(current.queueId)} · ${withThem ? `serving ${withThem.displayNumber}` : "free now"}`,
              body: { counterId: c.id },
            }
          }),
        ...queues
          .filter((q) => q.id !== current.queueId)
          .map((q) => {
            const n = q.tickets.filter((t) => t.status === "waiting").length
            return {
              key: `queue-${q.id}`,
              label: q.name,
              detail: `${q.isOpen ? "" : "Closed · "}${n} waiting`,
              body: { queueId: q.id },
            }
          }),
      ]
    : []

  useCounterShortcuts(counter !== null && !transferOpen && !helpOpen, (action: ShortcutAction) => {
    switch (action) {
      case "primary":
        if (current) void actions.done()
        else if (!counter?.isPaused && next) void actions.callNext()
        return
      case "again":
        return void actions.again()
      case "noshow":
        return void actions.noShow()
      case "transfer":
        if (current) setTransferOpen(true)
        return
      case "pause":
        return void actions.pause()
      case "search":
        return searchRef.current?.focus()
      case "help":
        return setHelpOpen(true)
    }
  })

  // Chime when the customer at this counter checks in ("Sound on counter screen" in Settings).
  // Only owners can read business settings; for everyone else the sound stays on.
  const isOwner = useAuth().me?.membership?.role === "owner"
  const settings = useLive(() => (isOwner ? api.business.get().then((r) => r.settings) : Promise.resolve(null)), 60_000, [isOwner])
  const soundOn = settings.data?.counterSound ?? true
  // Only a check-in we saw happen chimes: the ticket must have been on screen not yet checked in.
  const waitingForCheckIn = useRef(new Set<string>())
  const currentId = current?.id ?? null
  const isCheckedIn = current?.checkedInAt != null
  useEffect(() => {
    if (!currentId) return
    if (!isCheckedIn) waitingForCheckIn.current.add(currentId)
    else if (waitingForCheckIn.current.delete(currentId) && soundOn) playChime()
  }, [currentId, isCheckedIn, soundOn])

  // Forget the "called again" label once that ticket is no longer at the counter.
  useEffect(() => {
    if (calledAgainId && current?.id !== calledAgainId) setCalledAgainId(null)
  }, [calledAgainId, current?.id])

  if (connection === "loading") {
    return (
      <Shell>
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-indigo" aria-label="Loading the counter" />
        </div>
      </Shell>
    )
  }

  if (!counter) {
    return (
      <Shell>
        <section className="mx-auto mt-16 flex max-w-[460px] flex-col items-center gap-4 rounded-bento bg-white p-10 text-center">
          <h1 className="text-h2">{connection === "offline" ? "Can’t reach easyQ" : "No counters yet"}</h1>
          <p className="text-slate">
            {connection === "offline"
              ? "Check the connection. This screen retries every few seconds."
              : "Add a counter for this business, then open this screen on the counter’s device."}
          </p>
          <Link href="/dashboard" className="rounded-full bg-ink px-6 py-3 font-semibold text-white">
            Go to the dashboard
          </Link>
        </section>
      </Shell>
    )
  }

  const paused = counter.isPaused

  return (
    <Shell>
      {/* ------------------------------------------------------------ header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="flex h-12 items-center rounded-full bg-white px-4" aria-label="easyQ dashboard">
            <EasyQLogo markClassName="h-5 w-5" />
          </Link>
          <div className="flex flex-col">
            <span className="text-[0.8125rem] text-slate">{counter.name}</span>
            {counterQueues.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1.5 text-base font-semibold">
                  {queue?.name ?? "Choose a service"}
                  <ChevronDown className="h-4 w-4 text-slate" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>Call from</DropdownMenuLabel>
                  {counterQueues.map((q) => (
                    <DropdownMenuItem key={q.id} onSelect={() => chooseQueue(q.id)} className="gap-2">
                      <Check className={cn("h-4 w-4", q.id !== queue?.id && "invisible")} />
                      {q.name}
                      <span className="ml-auto pl-4 text-caption text-slate">
                        {q.tickets.filter((t) => t.status === "waiting").length} waiting
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <span className="text-base font-semibold">{queue?.name ?? "No service assigned"}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {connection === "offline" && (
            <span className="rounded-full bg-error px-3 py-1.5 text-caption font-semibold text-[#8A2418]">Offline · retrying</span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-12 items-center gap-2.5 rounded-full bg-white px-5 text-[0.9375rem] font-semibold">
              <span className={cn("h-[9px] w-[9px] rounded-full", paused ? "bg-[#A0A3AA]" : "bg-[#5BAA2E]")} aria-hidden="true" />
              {counter.name}
              <ChevronDown className="h-4 w-4 text-slate" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Switch counter</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {usable.map((c) => (
                <DropdownMenuItem key={c.id} onSelect={() => chooseCounter(c.id)} className="gap-2">
                  <Check className={cn("h-4 w-4", c.id !== counter.id && "invisible")} />
                  {c.name}
                  {c.isPaused && <span className="ml-auto pl-4 text-caption text-slate">Paused</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            onClick={() => void actions.pause()}
            disabled={busy !== null}
            className="flex h-12 items-center gap-2 rounded-full bg-white px-5 text-[0.9375rem] font-semibold disabled:opacity-60"
          >
            {busy === "pause" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : paused ? (
              <Play className="h-4 w-4" />
            ) : (
              <Pause className="h-4 w-4" />
            )}
            {paused ? "Resume" : "Pause counter"}
          </button>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Keyboard shortcuts"
            className="hidden h-12 w-12 items-center justify-center rounded-full bg-white sm:flex"
          >
            <Keyboard className="h-5 w-5" />
          </button>
          <AccountMenu className="h-12 w-12 text-[0.8125rem]" />
        </div>
      </header>

      {/* ------------------------------------------------------------ body */}
      <div className="flex flex-wrap gap-5">
        <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          {current ? (
            <ServingPanel
              ticket={current}
              next={paused ? null : next}
              calledAgain={calledAgainId === current.id}
              now={now}
              busy={busy}
              onDone={() => void actions.done()}
              onCallAgain={() => void actions.again()}
              onTransfer={() => setTransferOpen(true)}
              onNoShow={() => void actions.noShow()}
            />
          ) : paused ? (
            <PausedPanel counterName={counter.name} busy={busy} onResume={() => void actions.pause()} />
          ) : (
            <ReadyPanel counterName={counter.name} next={next} busy={busy} onCallNext={() => void actions.callNext()} />
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Waiting now" value={waiting.length} />
            <Stat label="Average wait" value={queue?.averageWaitMinutes == null ? "—" : `${queue.averageWaitMinutes} min`} />
            <Stat label="Served by you today" value={servedByYou} />
          </div>
        </main>

        <div className="min-w-0 flex-[1_1_340px]">
          <UpNext ref={searchRef} waiting={waiting} now={now} />
        </div>
      </div>

      {current && (
        <TransferDialog
          ticket={current}
          targets={transferTargets}
          open={transferOpen}
          busy={busy === "transfer"}
          onOpenChange={setTransferOpen}
          onTransfer={(t) => void actions.transfer(t)}
        />
      )}
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col gap-5 bg-surface px-4 pb-7 pt-5 text-ink sm:px-7">{children}</div>
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-card bg-white px-5 py-4">
      <p className="text-[0.875rem] text-slate">{label}</p>
      <p className="mt-1 text-[2rem] font-medium leading-tight">{value}</p>
    </div>
  )
}
