"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { MachineHead, TicketPaper, TicketStrip, TicketStub, TicketTab } from "./ticket-parts"
import { PortalTransition, type PortalOrigin } from "./portal-transition"
import { ticketView, type TicketPhase } from "./ticket-view"
import s from "./recruiter.module.css"

export const RECRUITER_PATH = "/recruiter"

/** Tear → portal opens (ms), and portal opens → backstage page (ms). The board's timings. */
const TEAR_MS = 900
const JOURNEY_MS = 5100

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** Centre of an element, in viewport coordinates. */
function centreOf(el: Element): PortalOrigin {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/**
 * Recruiter mode, stage 1 + 2. Drop it inside the landing hero's <section>
 * (which must be `position: relative`): an R-01 ticket machine on the right
 * edge prints one priority ticket; pulling it opens the portal and lands on
 * /recruiter. Under 820px it is a tear-off strip under the header instead.
 * Once the hero ticket scrolls out of view it docks as a lime tab pinned to
 * the right edge (the fast lane), and reprints when the hero comes back.
 */
export function RecruiterTicket() {
  const router = useRouter()
  const [phase, setPhase] = useState<TicketPhase>("live")
  const [docked, setDocked] = useState(false)
  const [cycle, setCycle] = useState(0)
  const [origin, setOrigin] = useState<PortalOrigin>({ x: 0, y: 0 })
  const anchorRef = useRef<HTMLSpanElement>(null)
  const sentinelRef = useRef<HTMLSpanElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])

  const clear = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }, [])
  const after = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])
  const enter = useCallback(() => {
    clear()
    router.push(RECRUITER_PATH)
  }, [clear, router])

  useEffect(() => {
    router.prefetch(RECRUITER_PATH)
    return clear
  }, [router, clear])

  // The phone strip sits under the hero's header: 100px when the header is one
  // row, 164px when it wraps onto two (the board's two positions).
  const [header, setHeader] = useState<"single" | "wrapped">()
  useEffect(() => {
    const el = anchorRef.current?.closest("section")?.querySelector("header")
    if (!el) return
    const ro = new ResizeObserver(() => setHeader(el.offsetHeight > 110 ? "wrapped" : "single"))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Docked = the bottom of the hero ticket (a 1px sentinel under the machine
  // head, or under the phone strip) has scrolled above the viewport. Coming
  // back to the hero reprints the ticket, unless it was hidden with ×.
  const dockedRef = useRef(false)
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      const past = !e.isIntersecting && e.boundingClientRect.top < 0
      if (past === dockedRef.current) return
      if (!past) setCycle((c) => c + 1)
      dockedRef.current = past
      setDocked(past)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // While the portal is open, the page falls back from where it was opened
  // and stops scrolling. At the hero that's the hero section; docked, the
  // hero is off-screen, so the whole page recedes instead. Undone on return.
  const journeyDocked = useRef(false)
  useEffect(() => {
    if (phase !== "journey") return
    const hero = anchorRef.current?.closest("section")
    const page = hero?.parentElement
    const target = journeyDocked.current ? page : hero
    const backdrop = journeyDocked.current ? document.body : page
    const html = document.documentElement
    if (!target) return
    const box = target.getBoundingClientRect()
    target.style.setProperty("--rq-x", `${origin.x - box.left}px`)
    target.style.setProperty("--rq-y", `${origin.y - box.top}px`)
    target.classList.add(s.recede)
    const backdropBg = backdrop?.style.background ?? ""
    if (backdrop) backdrop.style.background = "#0B0D12"
    const overflow = html.style.overflow
    html.style.overflow = "hidden"
    return () => {
      target.classList.remove(s.recede)
      target.style.removeProperty("--rq-x")
      target.style.removeProperty("--rq-y")
      if (backdrop) backdrop.style.background = backdropBg
      html.style.overflow = overflow
    }
  }, [phase, origin])

  const tear = () => {
    if (phase !== "live") return
    journeyDocked.current = false
    if (headRef.current) setOrigin(centreOf(headRef.current))
    setPhase("torn")
    clear()
    if (prefersReducedMotion()) return enter()
    after(TEAR_MS, () => setPhase("journey"))
    after(TEAR_MS + JOURNEY_MS, enter)
  }

  const go = (el: HTMLElement) => {
    journeyDocked.current = docked
    setOrigin(centreOf(el))
    clear()
    if (prefersReducedMotion()) return enter()
    setPhase("journey")
    after(JOURNEY_MS, enter)
  }

  const dismiss = () => {
    clear()
    setPhase("min")
  }

  const restore = () => {
    setPhase("live")
    setCycle((c) => c + 1)
  }

  const torn = phase === "torn" || phase === "journey"
  const view = ticketView({ phase, docked })

  return (
    <>
      <span ref={anchorRef} hidden />
      <span ref={sentinelRef} aria-hidden="true" className={cn(s.sentinel, "pointer-events-none absolute right-0 top-[362px] h-px w-px")} />

      {view.showMachine && (
        <div className={cn(s.scope, s.machine, "absolute right-0 top-[236px] z-[5] h-[460px] w-[236px] leading-[normal]")}>
          <div className="absolute right-[26px] top-[108px] z-[1] h-[350px] w-[184px] overflow-hidden">
            <div className={cycle % 2 ? s.pb : s.pa}>
              <div className={cn(s.hover, torn && s.gone)}>
                <div className={s.sway}>
                  <TicketPaper onTake={tear} />
                </div>
              </div>
            </div>
            {torn && <TicketStub />}
          </div>

          <MachineHead headRef={headRef} />

          <button
            type="button"
            onClick={dismiss}
            aria-label="Hide recruiter mode ticket"
            className={cn(s.x, "absolute -left-[18px] -top-[18px] z-[3] flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0")}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-[0_4px_10px_rgba(11,13,18,0.25)]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12" />
                <path d="M18 6L6 18" />
              </svg>
            </span>
          </button>
        </div>
      )}

      {view.showTab && <TicketTab docked={docked} onClick={(el) => (view.tabAction === "journey" ? go(el) : restore())} />}

      <TicketStrip onGo={go} header={header} />

      {phase === "journey" && <PortalTransition origin={origin} onSkip={enter} />}
    </>
  )
}
