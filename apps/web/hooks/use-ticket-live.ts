"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { PublicTicket } from "@easyq/contracts"
import { api, isApiError } from "@/lib/api-client"
import { queueTopic } from "@/lib/realtime"
import { useSignals } from "./use-signals"

export type TicketConnection = "loading" | "live" | "offline" | "not_found"

export interface TicketLive {
  ticket: PublicTicket | null
  connection: TicketConnection
  /** Fetch now (after an action, or from a "Try again" button). */
  refresh: () => Promise<void>
  /** Show a ticket an action just returned, without waiting for the next poll. */
  replace: (ticket: PublicTicket) => void
}

/** Nothing more can happen to the ticket, so polling stops. */
const isSettled = (t: PublicTicket) =>
  t.stage === "left" || (t.stage === "served" && t.feedbackGiven) || t.replacedByToken !== null

/**
 * The live state of one ticket. It listens on its queue's realtime channel and re-fetches through
 * the API when the queue changes, with a 30 s poll as a safety net (5 s without realtime).
 */
export function useTicketLive(token: string): TicketLive {
  const [ticket, setTicket] = useState<PublicTicket | null>(null)
  const [connection, setConnection] = useState<TicketConnection>("loading")
  const latest = useRef<PublicTicket | null>(null)

  const refresh = useCallback(async () => {
    try {
      const { ticket: next } = await api.public.getTicket(token)
      latest.current = next
      setTicket(next)
      setConnection("live")
    } catch (error) {
      if (isApiError(error) && error.code === "NOT_FOUND") setConnection("not_found")
      else if (isApiError(error) && error.status === 0) setConnection("offline")
      // Other errors (rate limit, a server hiccup): keep the last view, the next poll retries.
      else setConnection((c) => (c === "loading" ? "offline" : c))
    }
  }, [token])

  const replace = useCallback((next: PublicTicket) => {
    latest.current = next
    setTicket(next)
    setConnection("live")
  }, [])

  useEffect(() => {
    latest.current = null
    setTicket(null)
    setConnection("loading")
    void refresh()
  }, [refresh])

  const settled = ticket !== null && isSettled(ticket)
  const { pollMs } = useSignals(ticket && !settled ? [queueTopic(ticket.queueId)] : [], () => void refresh())

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return
      if (latest.current && isSettled(latest.current)) return
      void refresh()
    }
    const interval = setInterval(tick, pollMs)
    const onWake = () => tick()
    document.addEventListener("visibilitychange", onWake)
    window.addEventListener("online", onWake)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", onWake)
      window.removeEventListener("online", onWake)
    }
  }, [refresh, pollMs])

  return { ticket, connection, refresh, replace }
}
