"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { Eyebrow, H3, Mono, NextStopButton, s, StopHeader, StopSection } from "./parts"

const FILM_SRC = "/easyq-video/easyQ%20promo.mp4"
const FILM_POSTER = "/easyq-video/poster.jpg"

const WHO = [
  { who: "Customers", today: "Wait without knowing where they stand, so they can’t step away.", easyq: "Join from their own phone and watch their place move live." },
  { who: "Staff", today: "Juggle paper tokens and shout names across the room.", easyq: "Call the next person with one key on a counter screen." },
  { who: "Owners", today: "Only see how the day went once it’s over.", easyq: "A live dashboard, a TV display and analytics by hour." },
]

const STEPS = ["1 · Join", "2 · Wait", "3 · Called", "4 · At the counter", "5 · Done"]

/** The board's "Product walkthrough" card, playing the 45-second film inline when clicked. */
function Walkthrough() {
  const [playing, setPlaying] = useState(false)
  return (
    <div className={cn(s.rv, "relative aspect-video overflow-hidden rounded-[24px] border border-[#262B36] bg-[#12151C]")}>
      {playing ? (
        <video className="absolute inset-0 h-full w-full bg-black object-contain" src={FILM_SRC} poster={FILM_POSTER} controls autoPlay playsInline />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3.5 border-0 bg-transparent p-0 text-white"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized in this app */}
          <img src={FILM_POSTER} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-30" />
          <span aria-hidden="true" className="relative flex h-20 w-20 items-center justify-center rounded-full bg-lime">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="#0B0D12" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          </span>
          <span className="relative text-[19px] font-semibold">Product walkthrough</span>
          <span className="relative text-[15px] text-[#8A8F9B]">The 45-second film · with sound</span>
        </button>
      )}
    </div>
  )
}

const cell = "border-b border-[#1E222B]"

export function StopProblem({ cls, onNext }: { cls: string; onNext: () => void }) {
  return (
    <StopSection index={0} cls={cls}>
      <StopHeader n="01" eyebrow="Stop 01 · Problem & user flow" title="Nobody likes standing in a line they can’t see." />

      <div className={cn(s.rv, "flex flex-col")}>
        <div className={cn(s.drow, "grid grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] gap-6 border-b border-[#262B36] pb-3")}>
          <Eyebrow>Who</Eyebrow>
          <Eyebrow className={s.hideS}>What goes wrong today</Eyebrow>
          <Eyebrow className={s.hideS}>What easyQ does</Eyebrow>
        </div>
        {WHO.map((r) => (
          <div
            key={r.who}
            className={cn(s.drow, s.trow, "grid grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] gap-6 border-b border-[#1E222B] py-5 text-[18px] leading-[1.5]")}
          >
            <span className="font-semibold">{r.who}</span>
            <span className="text-on-dark">{r.today}</span>
            <span>{r.easyq}</span>
          </div>
        ))}
        <p className="mb-0 mt-[18px] text-[17px] leading-[1.6] text-on-dark">
          <span className={cn(s.lime, "font-semibold")}>Constraints I set:</span> no app to install, no sign-up and no phone number. The
          ticket is a web page.
        </p>
      </div>

      <Walkthrough />

      <div className={cn(s.rv, "flex flex-col gap-[18px]")}>
        <div className="flex flex-col gap-1.5">
          <H3 size={28}>The life of one ticket</H3>
          <p className="m-0 max-w-[680px] text-[17px] leading-[1.6] text-on-dark">
            What each side sees at every step, and what the database does underneath. The rest of this page explains the bottom row.
          </p>
        </div>
        <div className="overflow-x-auto rounded-[20px] border border-[#1E222B] bg-[#0E1117]">
          <div className="grid min-w-[940px] grid-cols-[130px_repeat(5,minmax(0,1fr))]">
            <span className={cn(cell, "px-[18px] py-4")} />
            {STEPS.map((t) => (
              <span key={t} className={cn(s.eyebrow, cell, "px-3.5 py-4 !text-white")}>
                {t}
              </span>
            ))}

            <span className={cn(cell, "p-[18px] text-[15px] font-semibold")}>Customer</span>
            {[
              "Scans the QR poster and types a name",
              "Watches the position live; a push arrives at 2nd in line",
              "Screen turns lime: chime, vibration, hold countdown",
              "Checks in at the named counter",
              "Rates the visit",
            ].map((t) => (
              <span key={t} className={cn(cell, "px-3.5 py-[18px] text-[15px] leading-[1.5]")}>
                {t}
              </span>
            ))}

            <span className={cn(cell, "p-[18px] text-[15px] font-semibold")}>Counter</span>
            <span className={cn(cell, "px-3.5 py-[18px] text-[15px] text-slate")}>–</span>
            <span className={cn(cell, "px-3.5 py-[18px] text-[15px] text-slate")}>–</span>
            <span className={cn(cell, "px-3.5 py-[18px] text-[15px] leading-[1.5]")}>
              Presses <Mono className="rounded-md bg-[#1A1E27] px-1.5 py-0.5 text-[13px]">Space</Mono> to call next
            </span>
            <span className={cn(cell, "px-3.5 py-[18px] text-[15px] leading-[1.5]")}>Serves, or marks a no-show</span>
            <span className={cn(cell, "px-3.5 py-[18px] text-[15px] leading-[1.5]")}>“Done” calls the next person</span>

            <span className="p-[18px] text-[15px] font-semibold text-lime">Database</span>
            <span className="px-3.5 py-[18px] text-[14px] leading-[1.5] text-on-dark">
              Atomic upsert issues <Mono className="text-white">A-07</Mono>
            </span>
            <span className="px-3.5 py-[18px] text-[14px] leading-[1.5] text-on-dark">Trigger sends an empty “changed” signal; page re-fetches</span>
            <span className="px-3.5 py-[18px] text-[14px] leading-[1.5] text-on-dark">
              <Mono className="text-white">SKIP LOCKED</Mono> claims the head of the line
            </span>
            <span className="px-3.5 py-[18px] text-[14px] leading-[1.5] text-on-dark">No check-in in time? The minute job marks it missed</span>
            <span className="px-3.5 py-[18px] text-[14px] leading-[1.5] text-on-dark">
              Trigger writes the history to <Mono className="text-white">ticket_events</Mono>
            </span>
          </div>
        </div>
      </div>

      <NextStopButton onClick={onNext}>Next stop: how each screen makes the next step obvious</NextStopButton>
    </StopSection>
  )
}
