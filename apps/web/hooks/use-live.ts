"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { isApiError } from "@/lib/api-client"

export type LiveConnection = "loading" | "live" | "offline" | "error"

export interface Live<T> {
  data: T | null
  connection: LiveConnection
  /** The last error code when the first load failed (e.g. UNAUTHORIZED for a bad display link). */
  errorCode: string | null
  refresh: () => Promise<void>
  /** Show data an action just returned without waiting for the next poll. */
  replace: (data: T) => void
}

/**
 * Polls `load` every `intervalMs` while the tab is visible, and re-fetches on
 * focus and when back online. Keeps the last good data through hiccups.
 * Session 7 swaps polling for realtime here, without changing any page.
 */
export function useLive<T>(load: () => Promise<T>, intervalMs: number, deps: unknown[] = []): Live<T> {
  const [data, setData] = useState<T | null>(null)
  const [connection, setConnection] = useState<LiveConnection>("loading")
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const loader = useRef(load)
  loader.current = load

  const refresh = useCallback(async () => {
    try {
      const next = await loader.current()
      setData(next)
      setConnection("live")
      setErrorCode(null)
    } catch (error) {
      if (isApiError(error) && error.status === 0) setConnection("offline")
      else {
        setErrorCode(isApiError(error) ? error.code : "INTERNAL")
        setConnection((c) => (c === "loading" ? "error" : c))
      }
    }
  }, [])

  useEffect(() => {
    setConnection("loading")
    void refresh()
    const tick = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    const interval = setInterval(tick, intervalMs)
    document.addEventListener("visibilitychange", tick)
    window.addEventListener("online", tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", tick)
      window.removeEventListener("online", tick)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh, intervalMs, ...deps])

  const replace = useCallback((next: T) => {
    setData(next)
    setConnection("live")
  }, [])

  return { data, connection, errorCode, refresh, replace }
}
