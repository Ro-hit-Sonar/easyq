"use client"

import { useEffect, useRef, useState } from "react"
import { subscribeToSignals } from "@/lib/realtime"

/** Poll this often while realtime signals are flowing: only a safety net. */
export const FALLBACK_POLL_MS = 30_000
/** Poll this often without realtime (not configured, or the channel failed). */
export const FAST_POLL_MS = 5_000
/** Several changes in a burst (call next touches two tickets) become one re-fetch. */
const DEBOUNCE_MS = 250

/**
 * Calls `onSignal` (debounced) when any of `topics` reports a change, and says how often the
 * caller should still poll: every 30 s while the channels are joined, every 5 s otherwise.
 */
export function useSignals(topics: string[], onSignal: () => void): { pollMs: number; realtime: boolean } {
  const [realtime, setRealtime] = useState(false)
  const handler = useRef(onSignal)
  handler.current = onSignal
  const key = topics.join(",")

  useEffect(() => {
    setRealtime(false)
    if (!key) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const unsubscribe = subscribeToSignals(
      key.split(","),
      () => {
        clearTimeout(timer)
        timer = setTimeout(() => handler.current(), DEBOUNCE_MS)
      },
      (status) => {
        setRealtime(status === "joined")
        // (Re)joining may follow a gap in which changes were missed: catch up once.
        if (status === "joined") handler.current()
      },
    )
    return () => {
      clearTimeout(timer)
      unsubscribe?.()
    }
  }, [key])

  return { pollMs: realtime ? FALLBACK_POLL_MS : FAST_POLL_MS, realtime }
}
