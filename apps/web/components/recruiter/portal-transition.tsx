"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"
import s from "./recruiter.module.css"

export type PortalOrigin = { x: number; y: number }

/** Delays (s) of the five queue dots dropping in; the third is the visitor, in lime. */
const DOTS = [
  { delay: 1.85, color: "#5A5F6B" },
  { delay: 1.93, color: "#5A5F6B" },
  { delay: 2.01, color: "#CDF83C" },
  { delay: 2.09, color: "#5A5F6B" },
  { delay: 2.17, color: "#5A5F6B" },
]

/**
 * Stage 2: a lime ring opens a dark portal from the ticket, the queue dots
 * stretch into lines and "Welcome backstage." appears, then everything fades
 * to dark (4.3 s + 0.8 s) for the backstage page to fade in over. Timings are
 * the board's. The parent owns the clock and calls `onSkip` / navigates.
 */
export function PortalTransition({ origin, onSkip }: { origin: PortalOrigin; onSkip: () => void }) {
  const vars = { "--rq-x": `${origin.x}px`, "--rq-y": `${origin.y}px` } as React.CSSProperties
  // Keyboard users land on "Skip intro" instead of the ticket that just flew away.
  const skipRef = useRef<HTMLButtonElement>(null)
  useEffect(() => skipRef.current?.focus({ preventScroll: true }), [])

  return createPortal(
    <div className={cn(s.scope, "fixed inset-0 z-[100] overflow-hidden font-sans leading-[normal]")} style={vars}>
      <div className={cn(s.clip, "absolute inset-0 bg-ink bg-[radial-gradient(rgba(143,152,227,0.2)_1px,transparent_1.5px)] bg-[length:28px_28px]")}>
        <div className={cn(s.out, "absolute inset-0")}>
          {["18%", "50%", "82%"].map((left) => (
            <span key={left} aria-hidden="true" className={cn(s.v, "absolute bottom-0 top-0 w-px")} style={{ left }} />
          ))}

          <div aria-hidden="true" className="absolute left-1/2 top-1/2 -ml-[17px] -mt-16 flex flex-col gap-[22px]">
            {DOTS.map((d) => (
              <span key={d.delay} className={s.in} style={{ animationDelay: `${d.delay}s` }}>
                <span className={cn(s.stretch, "block h-1 w-[34px] rounded-full")} style={{ background: d.color }} />
              </span>
            ))}
          </div>

          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[18px] p-6 text-center text-white">
            <span
              className={cn(s.up, "flex h-9 items-center gap-2 rounded-full border-[1.5px] border-lime px-4 text-[14px] font-semibold text-lime")}
              style={{ animationDelay: "2.85s" }}
            >
              <span className="h-[7px] w-[7px] rounded-full bg-lime" />
              Now serving R-01
            </span>
            <h2
              className={cn(s.up, "m-0 text-[clamp(44px,6vw,84px)] font-semibold leading-none tracking-[-0.035em]")}
              style={{ animationDelay: "3s" }}
            >
              Welcome backstage.
            </h2>
            <p
              className={cn(s.up, "m-0 max-w-[560px] text-[20px] leading-[1.45] text-on-dark")}
              style={{ animationDelay: "3.15s" }}
            >
              You just left the queue. This side shows how easyQ is built.
            </p>
          </div>
        </div>

        <button
          ref={skipRef}
          type="button"
          onClick={onSkip}
          className={cn(s.skip, s.in, "absolute bottom-7 right-7 h-11 cursor-pointer rounded-full border-0 bg-white/10 px-[18px] font-[inherit] text-[15px] font-semibold text-white")}
          style={{ animationDelay: "1.2s" }}
        >
          Skip intro
        </button>
      </div>

      <span
        aria-hidden="true"
        className={cn(s.ring, "pointer-events-none fixed box-border h-[200px] w-[200px] rounded-full border-8 border-lime")}
        style={{ left: origin.x - 100, top: origin.y - 100 }}
      />
    </div>,
    document.body
  )
}
