"use client"

import { useCallback, useEffect, useState } from "react"
import type { Counter, QueueWithTickets } from "@easyq/contracts"
import { api, isApiError } from "@/lib/api-client"

const POLL_MS = 5000

export type StaffConnection = "loading" | "live" | "offline"

export interface StaffLive {
  queues: QueueWithTickets[]
  counters: Counter[]
  connection: StaffConnection
  /** Fetch now (after an action, or from a "Retry" button). */
  refresh: () => Promise<void>
}

/**
 * The business's queues (with today's tickets) and counters, kept fresh for
 * the counter screen and the dashboard. Polls for now; session 7 swaps the
 * inside for a realtime "queue changed" channel without changing any page.
 */
export function useStaffLive(): StaffLive {
  const [queues, setQueues] = useState<QueueWithTickets[]>([])
  const [counters, setCounters] = useState<Counter[]>([])
  const [connection, setConnection] = useState<StaffConnection>("loading")

  const refresh = useCallback(async () => {
    try {
      const [q, c] = await Promise.all([api.queues.list(), api.counters.list()])
      setQueues(q.queues)
      setCounters(c.counters)
      setConnection("live")
    } catch (error) {
      // Keep the last view on a hiccup; only a failed first load or a lost network shows offline.
      if (isApiError(error) && error.status === 0) setConnection("offline")
      else setConnection((c) => (c === "loading" ? "offline" : c))
    }
  }, [])

  useEffect(() => {
    void refresh()
    const tick = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    const interval = setInterval(tick, POLL_MS)
    document.addEventListener("visibilitychange", tick)
    window.addEventListener("online", tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", tick)
      window.removeEventListener("online", tick)
    }
  }, [refresh])

  return { queues, counters, connection, refresh }
}
