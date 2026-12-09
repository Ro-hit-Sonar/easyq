"use client"

import { useCallback, useEffect, useState } from "react"
import type { Counter, QueueWithTickets } from "@easyq/contracts"
import { useAuth } from "@/components/auth/auth-provider"
import { api, isApiError } from "@/lib/api-client"
import { businessTopic } from "@/lib/realtime"
import { useSignals } from "./use-signals"

export type StaffConnection = "loading" | "live" | "offline"

export interface StaffLive {
  queues: QueueWithTickets[]
  counters: Counter[]
  connection: StaffConnection
  /** Fetch now (after an action, or from a "Retry" button). */
  refresh: () => Promise<void>
}

/**
 * The business's queues (with today's tickets) and counters, kept fresh for the counter screen
 * and the dashboard. Listens on the business's realtime channel (members only) and re-fetches
 * on each change, with a 30 s poll as a safety net (5 s without realtime).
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

  const businessId = useAuth().me?.membership?.businessId
  const { pollMs } = useSignals(businessId ? [businessTopic(businessId)] : [], () => void refresh())

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    const interval = setInterval(tick, pollMs)
    document.addEventListener("visibilitychange", tick)
    window.addEventListener("online", tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", tick)
      window.removeEventListener("online", tick)
    }
  }, [refresh, pollMs])

  return { queues, counters, connection, refresh }
}
