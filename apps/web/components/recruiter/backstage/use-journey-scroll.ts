"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { JourneyPosition } from "../journey"

export type JourneyScroll = JourneyPosition & {
  /** The page is long enough to scroll, so reveals run. Before that (and on very tall screens) everything shows. */
  live: boolean
  /** Highest stop index that has come into view; revealed stops stay revealed. */
  maxRev: number
  /** The finale has come into view. */
  finOn: boolean
}

const INITIAL: JourneyScroll = { live: false, active: -1, frac: 0, done: false, maxRev: -1, finOn: false }

/**
 * The board's measure(): on scroll/resize (one rAF per frame), the active stop
 * is the last section whose top has passed 38% of the viewport, its fraction
 * is how far past that line it is, a section is revealed at 88%, and the
 * journey is done when the finale reaches 55% or the page bottom is reached.
 * Sections are `[data-sec]` and the finale `[data-fin]` inside `root`.
 */
export function useJourneyScroll() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<JourneyScroll>(INITIAL)

  const measure = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    const vh = window.innerHeight
    const st = window.scrollY || document.documentElement.scrollTop || 0
    const sh = document.documentElement.scrollHeight

    if (sh <= vh + 4 || vh > 2400) {
      setState((s) => (s.live ? { ...INITIAL } : s))
      return
    }

    let active = -1
    let frac = 0
    let reveal = -1
    root.querySelectorAll<HTMLElement>("[data-sec]").forEach((el, i) => {
      const b = el.getBoundingClientRect()
      if (b.top <= vh * 0.38) {
        active = i
        frac = Math.max(0, Math.min(1, (vh * 0.38 - b.top) / Math.max(1, b.height)))
      }
      if (b.top <= vh * 0.88) reveal = i
    })

    let done = false
    let finOn = false
    const fin = root.querySelector<HTMLElement>("[data-fin]")
    if (fin) {
      const t = fin.getBoundingClientRect().top
      if (t <= vh * 0.55) done = true
      if (t <= vh * 0.9) finOn = true
    }
    if (st + vh >= sh - 4) done = true

    setState((s) => {
      const maxRev = Math.max(s.maxRev, reveal)
      const fo = s.finOn || finOn
      const same =
        s.live && s.active === active && Math.abs(s.frac - frac) <= 0.01 && s.done === done && s.maxRev === maxRev && s.finOn === fo
      return same ? s : { live: true, active, frac, done, maxRev, finOn: fo }
    })
  }, [])

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        measure()
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    const t = window.setTimeout(measure, 60)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      cancelAnimationFrame(raf)
      window.clearTimeout(t)
    }
  }, [measure])

  /** Scroll stop `i` to the top (under the sticky bar, via scroll-margin). */
  const go = useCallback((i: number) => {
    const el = rootRef.current?.querySelector(`[data-sec="${i}"]`)
    if (!el) return
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" })
  }, [])

  return { rootRef, state, go }
}
