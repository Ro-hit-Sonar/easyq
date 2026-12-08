"use client"

import { useState, useEffect } from "react"
import { AppHeader } from "@/components/app-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatCard } from "@/components/ui/stat-card"
import { StatusPill } from "@/components/ui/status-pill"
import { InfoBanner } from "@/components/ui/queue-progress"
import { useToast } from "@/hooks/use-toast"
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react"
import { QRCodeDisplay } from "@/components/qr-code-display"
import { cn } from "@/lib/utils"

interface Customer {
  id: string
  name: string
  position: number
  status: "waiting" | "served"
  joinedAt: string
}

interface Queue {
  id: string
  name: string
  customers: Customer[]
  createdAt: string
  isActive: boolean
}

/** Presentational ticket label derived from the customer's real position. */
const ticketCode = (position: number) => `A-${String(position).padStart(2, "0")}`

const minutesWaiting = (joinedAt: string) =>
  Math.max(0, Math.round((Date.now() - new Date(joinedAt).getTime()) / 60000))

export default function DashboardPage() {
  const [queueName, setQueueName] = useState("")
  const [activeQueues, setActiveQueues] = useState<Queue[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(null)
  const { toast } = useToast()

  // Fetch all queues from API
  const fetchAllQueues = async (showLoading = false) => {
    try {
      if (showLoading) setIsLoading(true)
      setIsRefreshing(true)
      setApiError(null)

      const response = await fetch("/api/queue/all", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store", // Prevent caching issues
      })

      // Check if response is actually JSON
      const contentType = response.headers.get("content-type")
      if (!contentType || !contentType.includes("application/json")) {
        const textResponse = await response.text()
        throw new Error(`Expected JSON response but got ${contentType}. Response: ${textResponse.substring(0, 100)}...`)
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}: Failed to fetch queues`)
      }

      setActiveQueues(data.queues || [])
    } catch (error) {
      console.error("Error fetching queues:", error)

      const errorMessage = error instanceof Error ? error.message : "Unknown error occurred"
      setApiError(errorMessage)

      toast({
        title: "Error loading queues",
        description: `Unable to load queue data: ${errorMessage}`,
        variant: "destructive",
      })

      setActiveQueues([])
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  // Load queues on component mount
  useEffect(() => {
    fetchAllQueues(true)
  }, [])

  // Auto-refresh queues every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchAllQueues(false)
    }, 10000)

    return () => clearInterval(interval)
  }, [])

  // Create new queue
  const createQueue = async () => {
    if (!queueName.trim()) {
      toast({
        title: "Queue name required",
        description: "Please enter a name for your queue.",
        variant: "destructive",
      })
      return
    }

    setIsCreating(true)

    try {
      const response = await fetch("/api/queue/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: queueName.trim() }),
        cache: "no-store", // Prevent caching issues
      })

      const contentType = response.headers.get("content-type")
      if (!contentType || !contentType.includes("application/json")) {
        const textResponse = await response.text()
        console.error("Dashboard: Non-JSON response:", textResponse.substring(0, 200))
        throw new Error(`Expected JSON response but got ${contentType}. This might be a routing issue.`)
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}: Failed to create queue`)
      }

      // Refresh all queues to get the latest data
      await fetchAllQueues(false)

      setQueueName("")
      setShowCreate(false)
      setSelectedQueueId(data.queue.id)

      toast({
        title: "Queue created successfully!",
        description: data.message,
      })
    } catch (error) {
      console.error("Error creating queue:", error)
      toast({
        title: "Failed to create queue",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsCreating(false)
    }
  }

  // Remove customer from queue
  const removeCustomer = async (queueId: string, customerId: string) => {
    try {
      const response = await fetch(`/api/queue/${queueId}/remove`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ customerId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to remove customer")
      }

      await fetchAllQueues(false)

      toast({
        title: "Customer removed",
        description: data.message,
      })
    } catch (error) {
      console.error("Error removing customer:", error)
      toast({
        title: "Failed to remove customer",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  // Mark customer as served
  const markAsServed = async (queueId: string, customerId: string) => {
    try {
      const response = await fetch(`/api/queue/${queueId}/serve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ customerId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to mark customer as served")
      }

      await fetchAllQueues(false)

      toast({
        title: "Customer served",
        description: data.message,
      })
    } catch (error) {
      console.error("Error serving customer:", error)
      toast({
        title: "Failed to serve customer",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  // Delete entire queue
  const deleteQueue = async (queueId: string) => {
    try {
      const response = await fetch(`/api/queue/${queueId}/delete`, {
        method: "DELETE",
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete queue")
      }

      await fetchAllQueues(false)
      setSelectedQueueId((current) => (current === queueId ? null : current))

      toast({
        title: "Queue deleted",
        description: data.message,
        variant: "destructive",
      })
    } catch (error) {
      console.error("Error deleting queue:", error)
      toast({
        title: "Failed to delete queue",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  // Copy queue link
  const copyQueueLink = (queueId: string) => {
    const link = `${window.location.origin}/queue/${queueId}`
    navigator.clipboard.writeText(link)

    toast({
      title: "Link copied!",
      description: "Queue link has been copied to clipboard.",
    })
  }

  const getWaitingCustomers = (customers: Customer[]) => customers.filter((c) => c.status === "waiting")

  const getServedCustomers = (customers: Customer[]) => customers.filter((c) => c.status === "served")

  const averageWait = (customers: Customer[]) => {
    const waiting = getWaitingCustomers(customers)
    if (waiting.length === 0) return "—"
    const total = waiting.reduce((sum, c) => sum + minutesWaiting(c.joinedAt), 0)
    return `${Math.round(total / waiting.length)} min`
  }

  const selectedQueue =
    activeQueues.find((q) => q.id === selectedQueueId) ?? activeQueues[0] ?? null

  const totalWaiting = activeQueues.reduce(
    (total, queue) => total + getWaitingCustomers(queue.customers).length,
    0
  )
  const totalServed = activeQueues.reduce(
    (total, queue) => total + getServedCustomers(queue.customers).length,
    0
  )

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="flex flex-col items-center rounded-card bg-white px-10 py-12">
          <Loader2 className="mb-4 h-7 w-7 animate-spin text-indigo" />
          <p className="text-body text-slate">Loading your queues…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AppHeader
        active="Queues"
        action={
          <Button
            variant="secondaryPill"
            size="sm36"
            onClick={() => fetchAllQueues(false)}
            disabled={isRefreshing}
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        }
      />

      <main className="mx-auto max-w-[1600px] px-4 pb-20 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 py-8">
          <h1 className="text-[2rem] font-medium tracking-tight sm:text-h1">
            Queues
          </h1>
          <Button
            variant="primary"
            size="md44"
            onClick={() => setShowCreate((open) => !open)}
          >
            {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showCreate ? "Cancel" : "New queue"}
          </Button>
        </div>

        {apiError && (
          <div className="mb-6 flex items-start gap-3 rounded-card bg-error p-5">
            <AlertCircle className="mt-0.5 h-5 w-5 text-ink" />
            <div>
              <p className="text-label">API connection issue</p>
              <p className="mt-1 text-caption text-slate">{apiError}</p>
              <Button
                variant="tertiary"
                size="sm36"
                onClick={() => fetchAllQueues(true)}
                className="mt-3"
              >
                Retry connection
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
                onKeyDown={(e) => e.key === "Enter" && createQueue()}
              />
              <Button
                variant="primary"
                size="md44"
                onClick={createQueue}
                disabled={isCreating || !queueName.trim()}
              >
                {isCreating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Create queue
              </Button>
            </div>
            <p className="mt-2 text-caption text-slate">
              Customers join by scanning the queue&apos;s QR code — no sign-up
              needed.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Waiting now" value={totalWaiting} />
          <StatCard label="Open queues" value={activeQueues.length} />
          <StatCard label="Served today" value={totalServed} />
        </div>

        {/* ------------------------------------------------- Queues table */}
        <div className="mt-6 overflow-hidden rounded-card bg-white">
          {activeQueues.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-h3">No queues yet</p>
              <p className="mt-2 text-body text-slate">
                Create your first queue and share its QR code.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead>
                  <tr className="border-b border-mist text-caption text-slate">
                    <th className="px-6 py-4 font-normal">Service</th>
                    <th className="px-6 py-4 font-normal">Waiting</th>
                    <th className="px-6 py-4 font-normal">Avg wait</th>
                    <th className="px-6 py-4 font-normal">Served today</th>
                    <th className="px-6 py-4 font-normal">Status</th>
                    <th className="px-6 py-4 font-normal" />
                  </tr>
                </thead>
                <tbody>
                  {activeQueues.map((queue) => {
                    const waiting = getWaitingCustomers(queue.customers)
                    const isSelected = selectedQueue?.id === queue.id
                    return (
                      <tr
                        key={queue.id}
                        onClick={() => setSelectedQueueId(queue.id)}
                        className={cn(
                          "cursor-pointer border-b border-mist text-body last:border-b-0",
                          isSelected ? "bg-surface" : "hover:bg-surface/60"
                        )}
                      >
                        <td className="px-6 py-4">
                          <span className="flex items-center gap-3">
                            <span className="flex h-8 w-8 items-center justify-center rounded-chip bg-ink text-label text-white">
                              {queue.name.charAt(0).toUpperCase()}
                            </span>
                            {queue.name}
                          </span>
                        </td>
                        <td className="px-6 py-4">{waiting.length}</td>
                        <td className="px-6 py-4">{averageWait(queue.customers)}</td>
                        <td className="px-6 py-4">
                          {getServedCustomers(queue.customers).length}
                        </td>
                        <td className="px-6 py-4">
                          <StatusPill
                            status={queue.isActive ? "called" : "transferred"}
                            label={queue.isActive ? "Open" : "Closed"}
                          />
                        </td>
                        <td className="px-6 py-4">
                          <span className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              aria-label="Copy join link"
                              onClick={(e) => {
                                e.stopPropagation()
                                copyQueueLink(queue.id)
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
                                deleteQueue(queue.id)
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-slate hover:bg-error hover:text-ink"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ---------------------------------------------- Selected queue */}
        {selectedQueue && (
          <div className="mt-10">
            <h2 className="text-h3">{selectedQueue.name}</h2>
            <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_320px]">
              <div className="rounded-card bg-white p-6">
                <div className="flex items-center justify-between">
                  <p className="text-label">Up next</p>
                  <p className="text-caption text-slate">
                    {getWaitingCustomers(selectedQueue.customers).length} waiting
                  </p>
                </div>

                {getWaitingCustomers(selectedQueue.customers).length === 0 ? (
                  <p className="py-10 text-center text-body text-slate">
                    Nobody is waiting right now.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-mist">
                    {getWaitingCustomers(selectedQueue.customers).map(
                      (customer, index) => (
                        <li
                          key={customer.id}
                          className={cn(
                            "flex items-center gap-4 rounded-field px-3 py-3",
                            index === 0 && "bg-success/40"
                          )}
                        >
                          <span className="w-14 text-label">
                            {ticketCode(customer.position)}
                          </span>
                          <span className="flex-1">
                            <span className="block text-body">{customer.name}</span>
                            <span className="block text-caption text-slate">
                              Waiting {minutesWaiting(customer.joinedAt)} min
                            </span>
                          </span>
                          <Button
                            variant="primary"
                            size="sm36"
                            onClick={() => markAsServed(selectedQueue.id, customer.id)}
                          >
                            <Check className="h-4 w-4" />
                            Serve
                          </Button>
                          <button
                            type="button"
                            aria-label={`Remove ${customer.name}`}
                            onClick={() =>
                              removeCustomer(selectedQueue.id, customer.id)
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate hover:bg-error hover:text-ink"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </li>
                      )
                    )}
                  </ul>
                )}

                {getServedCustomers(selectedQueue.customers).length > 0 && (
                  <>
                    <p className="mt-8 text-label">Served</p>
                    <ul className="mt-2 divide-y divide-mist">
                      {getServedCustomers(selectedQueue.customers).map(
                        (customer) => (
                          <li
                            key={customer.id}
                            className="flex items-center gap-4 px-3 py-3"
                          >
                            {/* No ticket code here: positions re-index after
                                each serve, so a served customer's old number
                                would collide with whoever now holds it. */}
                            <span className="flex-1 text-body text-slate">
                              {customer.name}
                            </span>
                            <StatusPill status="served" />
                          </li>
                        )
                      )}
                    </ul>
                  </>
                )}
              </div>

              <div className="space-y-4">
                <QRCodeDisplay queueId={selectedQueue.id} />
                {selectedQueue.id.startsWith("demo-") && (
                  <InfoBanner>
                    This is a demo queue. Queues live in server memory, so they
                    reset when the server restarts.
                  </InfoBanner>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
