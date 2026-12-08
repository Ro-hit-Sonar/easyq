"use client"

import { useState } from "react"
import type { Counter, QueueWithTickets, Ticket } from "@easyq/contracts"
import { AlertCircle, ArrowRight, Check, Copy, Loader2, Plus, RefreshCw, Trash2, UserX, X } from "lucide-react"
import { CountersSection } from "@/components/admin/counters-section"
import { AppHeader } from "@/components/app-header"
import { QueueSwitch } from "@/components/counter/queue-switch"
import { QRCodeDisplay } from "@/components/qr-code-display"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { InfoBanner } from "@/components/ui/queue-progress"
import { StatCard } from "@/components/ui/stat-card"
import { StatusPill } from "@/components/ui/status-pill"
import { useStaffLive } from "@/hooks/use-staff-live"
import { useToast } from "@/hooks/use-toast"
import { api, errorMessage } from "@/lib/api-client"
import { minutesSince } from "@/lib/staff-format"
import { cn } from "@/lib/utils"

const waitingOf = (q: QueueWithTickets) => q.tickets.filter((t) => t.status === "waiting")
const calledOf = (q: QueueWithTickets) => q.tickets.filter((t) => t.status === "called" || t.status === "serving")
const servedOf = (q: QueueWithTickets) => q.tickets.filter((t) => t.status === "served")
const counterNames = (counters: Counter[], queueId: string) =>
  counters
    .filter((c) => c.queueIds.includes(queueId))
    .map((c) => c.name.replace(/^Counter\s+/i, ""))
    .join(", ") || "—"

export default function DashboardPage() {
  const { queues, counters, connection, refresh } = useStaffLive()
  const [queueName, setQueueName] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(null)
  const { toast } = useToast()

  /** Runs a staff action, refreshes, and toasts on failure. `key` disables the button while it runs. */
  const act = async (key: string, fn: () => Promise<unknown>, failTitle: string, done?: string) => {
    if (busy) return
    setBusy(key)
    try {
      await fn()
      await refresh()
      if (done) toast({ title: done })
    } catch (error) {
      toast({ title: failTitle, description: errorMessage(error), variant: "destructive" })
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  const reload = async () => {
    setIsRefreshing(true)
    await refresh()
    setIsRefreshing(false)
  }

  const createQueue = async () => {
    if (!queueName.trim()) return
    setIsCreating(true)
    try {
      const { queue } = await api.queues.create({ name: queueName.trim() })
      await refresh()
      setQueueName("")
      setShowCreate(false)
      setSelectedQueueId(queue.id)
      toast({ title: "Queue created", description: `“${queue.name}” is open. Share its QR code to start.` })
    } catch (error) {
      toast({ title: "Couldn’t create the queue", description: errorMessage(error), variant: "destructive" })
    } finally {
      setIsCreating(false)
    }
  }

  const copyQueueLink = (slug: string) => {
    void navigator.clipboard.writeText(`${window.location.origin}/queue/${slug}`)
    toast({ title: "Link copied", description: "The join link is on your clipboard." })
  }

  if (connection === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="flex flex-col items-center rounded-card bg-white px-10 py-12">
          <Loader2 className="mb-4 h-7 w-7 animate-spin text-indigo" />
          <p className="text-body text-slate">Loading your queues…</p>
        </div>
      </div>
    )
  }

  const selectedQueue = queues.find((q) => q.id === selectedQueueId) ?? queues[0] ?? null
  const totalWaiting = queues.reduce((n, q) => n + waitingOf(q).length, 0)
  const totalServed = queues.reduce((n, q) => n + servedOf(q).length, 0)
  const openCount = queues.filter((q) => q.isOpen).length
  const counterName = (t: Ticket) => counters.find((c) => c.id === t.counterId)?.name ?? "No counter"

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AppHeader
        active="Queues"
        action={
          <Button variant="secondaryPill" size="sm36" onClick={() => void reload()} disabled={isRefreshing}>
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        }
      />

      <main className="mx-auto max-w-[1600px] px-4 pb-20 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 py-8">
          <h1 className="text-[2rem] font-medium tracking-tight sm:text-h1">Queues</h1>
          <Button variant="primary" size="md44" onClick={() => setShowCreate((open) => !open)}>
            {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showCreate ? "Cancel" : "New queue"}
          </Button>
        </div>

        {connection === "offline" && (
          <div className="mb-6 flex items-start gap-3 rounded-card bg-error p-5">
            <AlertCircle className="mt-0.5 h-5 w-5 text-ink" />
            <div>
              <p className="text-label">Can’t reach easyQ</p>
              <p className="mt-1 text-caption text-slate">Showing the last data we had. We keep retrying every few seconds.</p>
              <Button variant="tertiary" size="sm36" onClick={() => void reload()} className="mt-3">
                Retry now
              </Button>
            </div>
          </div>
        )}

        {showCreate && (
          <div className="mb-6 rounded-card bg-white p-6">
            <Label htmlFor="queueName" className="text-label">
              Queue name
            </Label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <Input
                id="queueName"
                placeholder="e.g. General consultation"
                value={queueName}
                onChange={(e) => setQueueName(e.target.value)}
                className="h-11 flex-1 rounded-field border-mist bg-white"
                onKeyDown={(e) => e.key === "Enter" && void createQueue()}
              />
              <Button variant="primary" size="md44" onClick={() => void createQueue()} disabled={isCreating || !queueName.trim()}>
                {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Create queue
              </Button>
            </div>
            <p className="mt-2 text-caption text-slate">Customers join by scanning the queue&apos;s QR code — no sign-up needed.</p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Waiting now" value={totalWaiting} />
          <StatCard label="Open queues" value={`${openCount} of ${queues.length}`} />
          <StatCard label="Served today" value={totalServed} />
        </div>

        {/* ------------------------------------------------- Queues table (AdminQueues frame) */}
        <div className="mt-6 overflow-hidden rounded-panel bg-white">
          {queues.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-h3">No queues yet</p>
              <p className="mt-2 text-body text-slate">Create your first queue and share its QR code.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead>
                  <tr className="border-b border-mist text-caption text-slate">
                    <th className="px-6 py-4 font-normal">Service</th>
                    <th className="px-6 py-4 font-normal">Waiting</th>
                    <th className="px-6 py-4 font-normal">Avg wait</th>
                    <th className="px-6 py-4 font-normal">Served today</th>
                    <th className="px-6 py-4 font-normal">Counters</th>
                    <th className="px-6 py-4 font-normal">Status</th>
                    <th className="px-6 py-4 font-normal" />
                  </tr>
                </thead>
                <tbody>
                  {queues.map((queue) => (
                    <tr
                      key={queue.id}
                      onClick={() => setSelectedQueueId(queue.id)}
                      className={cn(
                        "cursor-pointer border-b border-mist text-body last:border-b-0",
                        selectedQueue?.id === queue.id ? "bg-surface" : "hover:bg-surface/60",
                      )}
                    >
                      <td className="px-6 py-4">
                        <span className="flex items-center gap-3 font-semibold">
                          <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-graphite text-label text-lime">
                            {queue.prefix}
                          </span>
                          {queue.name}
                        </span>
                      </td>
                      <td className="px-6 py-4">{waitingOf(queue).length}</td>
                      <td className="px-6 py-4">{queue.averageWaitMinutes === null ? "—" : `${queue.averageWaitMinutes} min`}</td>
                      <td className="px-6 py-4">{servedOf(queue).length}</td>
                      <td className="px-6 py-4">{counterNames(counters, queue.id)}</td>
                      <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <QueueSwitch
                          open={queue.isOpen}
                          disabled={busy !== null}
                          label={queue.name}
                          onChange={(isOpen) =>
                            void act(
                              `open-${queue.id}`,
                              () => api.queues.update(queue.id, { isOpen }),
                              "Couldn’t change the queue",
                              isOpen ? `${queue.name} is open` : `${queue.name} is closed to new customers`,
                            )
                          }
                        />
                      </td>
                      <td className="px-6 py-4">
                        <span className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            aria-label="Copy join link"
                            onClick={(e) => {
                              e.stopPropagation()
                              copyQueueLink(queue.slug)
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate hover:bg-mist hover:text-ink"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete queue"
                            onClick={(e) => {
                              e.stopPropagation()
                              void act(
                                `delete-${queue.id}`,
                                async () => {
                                  await api.queues.remove(queue.id)
                                  setSelectedQueueId((current) => (current === queue.id ? null : current))
                                },
                                "Couldn’t delete the queue",
                                "Queue deleted",
                              )
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate hover:bg-error hover:text-ink"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ---------------------------------------------- Selected queue */}
        {selectedQueue && (
          <div className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h3">{selectedQueue.name}</h2>
              <Button
                variant="primary"
                size="md44"
                disabled={busy !== null || waitingOf(selectedQueue).length === 0}
                onClick={() =>
                  void act(
                    "call-next",
                    async () => {
                      const { ticket } = await api.queues.callNext(selectedQueue.id)
                      if (ticket) toast({ title: `Called ${ticket.displayNumber}`, description: ticket.name })
                    },
                    "Couldn’t call the next person",
                  )
                }
              >
                {busy === "call-next" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {waitingOf(selectedQueue)[0] ? `Call next · ${waitingOf(selectedQueue)[0]!.displayNumber}` : "Nobody waiting"}
              </Button>
            </div>

            <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_320px]">
              <div className="rounded-card bg-white p-6">
                {calledOf(selectedQueue).length > 0 && (
                  <div className="mb-8">
                    <p className="text-label">Now serving</p>
                    <ul className="mt-3 flex flex-col gap-2">
                      {calledOf(selectedQueue).map((t) => (
                        <li key={t.id} className="flex flex-wrap items-center gap-4 rounded-field bg-graphite px-4 py-3 text-white">
                          <span className="w-16 text-h3 text-lime">{t.displayNumber}</span>
                          <span className="min-w-[140px] flex-1">
                            <span className="block text-body">{t.name}</span>
                            <span className="block text-caption text-[#B9BDC7]">
                              {counterName(t)} · {t.checkedInAt ? "checked in" : `called ${minutesSince(t.calledAt)} min ago`}
                            </span>
                          </span>
                          <Button
                            variant="primary"
                            size="sm36"
                            disabled={busy !== null}
                            onClick={() => void act(`served-${t.id}`, () => api.tickets.markServed(t.id), "Couldn’t mark as served")}
                          >
                            <Check className="h-4 w-4" />
                            Done
                          </Button>
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => void act(`noshow-${t.id}`, () => api.tickets.markNoShow(t.id), "Couldn’t mark as no-show")}
                            className="flex h-9 items-center gap-1.5 rounded-full bg-error px-4 text-label text-[#8A2418] disabled:opacity-50"
                          >
                            <UserX className="h-4 w-4" />
                            No-show
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <p className="text-label">Up next</p>
                  <p className="text-caption text-slate">{waitingOf(selectedQueue).length} waiting</p>
                </div>

                {waitingOf(selectedQueue).length === 0 ? (
                  <p className="py-10 text-center text-body text-slate">Nobody is waiting right now.</p>
                ) : (
                  <ul className="mt-4 divide-y divide-mist">
                    {waitingOf(selectedQueue).map((t, index) => (
                      <li key={t.id} className={cn("flex items-center gap-4 rounded-field px-3 py-3", index === 0 && "bg-success/40")}>
                        <span className="w-14 text-label">{t.displayNumber}</span>
                        <span className="flex-1">
                          <span className="block text-body">{t.name}</span>
                          <span className="block text-caption text-slate">Waiting {minutesSince(t.joinedAt)} min</span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${t.name}`}
                          disabled={busy !== null}
                          onClick={() => void act(`remove-${t.id}`, () => api.tickets.remove(t.id), "Couldn’t remove", "Removed from the queue")}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-slate hover:bg-error hover:text-ink"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {servedOf(selectedQueue).length > 0 && (
                  <>
                    <p className="mt-8 text-label">Served</p>
                    <ul className="mt-2 divide-y divide-mist">
                      {servedOf(selectedQueue).map((t) => (
                        <li key={t.id} className="flex items-center gap-4 px-3 py-3">
                          <span className="w-14 text-label text-slate">{t.displayNumber}</span>
                          <span className="flex-1 text-body text-slate">{t.name}</span>
                          <StatusPill status="served" />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className="space-y-4">
                <QRCodeDisplay slug={selectedQueue.slug} />
                {selectedQueue.slug.startsWith("demo-") && (
                  <InfoBanner>This is a demo queue. Queues live in server memory, so they reset when the server restarts.</InfoBanner>
                )}
              </div>
            </div>
          </div>
        )}

        <CountersSection counters={counters} queues={queues} onChanged={refresh} />
      </main>
    </div>
  )
}
