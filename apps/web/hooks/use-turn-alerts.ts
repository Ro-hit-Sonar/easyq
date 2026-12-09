"use client"

import { useEffect, useRef } from "react"
import type { PublicTicket, TicketStage } from "@easyq/contracts"
import { turnAlert } from "@easyq/core/rules/customer"
import { playChime, unlockAudio } from "@/lib/chime"

const FLASH_MS = 1000

/**
 * In-page turn alerts for a customer who keeps the ticket page open: when the ticket reaches
 * "almost" or is called, chime, vibrate and flash the tab title until the page is looked at.
 * Which change deserves an alert is the core rule `turnAlert`.
 */
export function useTurnAlerts(ticket: PublicTicket | null): void {
  const previous = useRef<{ token: string; stage: TicketStage } | null>(null)

  // Browsers only allow sound after a tap: the first one on the page unlocks it.
  useEffect(() => {
    const unlock = () => unlockAudio()
    window.addEventListener("pointerdown", unlock, { once: true })
    window.addEventListener("keydown", unlock, { once: true })
    return () => {
      window.removeEventListener("pointerdown", unlock)
      window.removeEventListener("keydown", unlock)
    }
  }, [])

  const token = ticket?.token
  const stage = ticket?.stage
  const label = ticket?.displayNumber

  useEffect(() => {
    if (!token || !stage) return
    const prev = previous.current?.token === token ? previous.current.stage : null
    previous.current = { token, stage }
    const kind = turnAlert(prev, stage)
    if (!kind) return

    playChime(kind === "turn" ? 3 : 1)
    navigator.vibrate?.(kind === "turn" ? [300, 150, 300, 150, 300] : [200, 100, 200])
    return flashTitle(kind === "turn" ? `🔔 Your turn! ${label}` : `🔔 Almost your turn · ${label}`)
  }, [token, stage, label])
}

/** Alternates the tab title with `message` until the tab is visible and focused. */
function flashTitle(message: string): () => void {
  const original = document.title
  const seen = () => document.visibilityState === "visible" && document.hasFocus()
  if (seen()) return () => {}
  let on = false
  const stop = () => {
    clearInterval(timer)
    document.title = original
    window.removeEventListener("focus", check)
    document.removeEventListener("visibilitychange", check)
  }
  const check = () => {
    if (seen()) stop()
  }
  const timer = setInterval(() => {
    on = !on
    document.title = on ? message : original
  }, FLASH_MS)
  window.addEventListener("focus", check)
  document.addEventListener("visibilitychange", check)
  return stop
}
