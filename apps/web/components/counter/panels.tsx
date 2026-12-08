"use client"

import type { Ticket } from "@easyq/contracts"
import { ArrowRight, Loader2, Pause } from "lucide-react"
import { elapsed, minutesSince } from "@/lib/staff-format"
import { cn } from "@/lib/utils"

/** Which button is running, so it can show a spinner and the rest disable. */
export type Busy = null | "call" | "done" | "again" | "noshow" | "transfer" | "pause"

const Spin = ({ show }: { show: boolean }) => (show ? <Loader2 className="h-5 w-5 animate-spin" /> : null)

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd className={cn("rounded-[6px] bg-surface px-2 py-0.5 font-sans text-[0.8125rem] font-semibold text-ink", className)}>
      {children}
    </kbd>
  )
}

const panel = "flex min-h-[520px] flex-col rounded-bento"

// ---------------------------------------------------------------- Ready

export function ReadyPanel({
  counterName,
  next,
  busy,
  onCallNext,
}: {
  counterName: string
  next: Ticket | null
  busy: Busy
  onCallNext: () => void
}) {
  return (
    <section className={cn(panel, "items-center justify-center gap-5 bg-white px-6 py-10 text-center")} aria-live="polite">
      <span className="text-base text-slate">{counterName} is free</span>
      <h1 className="text-[2.25rem] font-medium leading-[1.1] tracking-[-0.02em] sm:text-[2.75rem]">
        {next ? "Ready for the next person" : "Nobody is waiting"}
      </h1>
      <button
        type="button"
        onClick={onCallNext}
        disabled={!next || busy !== null}
        className="mt-2 flex h-[88px] items-center gap-5 rounded-full bg-lime pl-9 pr-4 text-[1.375rem] font-semibold transition-transform hover:scale-[1.01] disabled:opacity-50 sm:text-[1.625rem]"
      >
        {next ? `Call next · ${next.displayNumber}` : "Waiting for customers"}
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-lime">
          {busy === "call" ? <Loader2 className="h-6 w-6 animate-spin" /> : <ArrowRight className="h-6 w-6" />}
        </span>
      </button>
      <p className="text-[0.9375rem] text-slate">
        Press <Kbd>Space</Kbd> to call next
      </p>
    </section>
  )
}

// ---------------------------------------------------------------- Serving

export function ServingPanel({
  ticket,
  next,
  calledAgain,
  now,
  busy,
  onDone,
  onCallAgain,
  onTransfer,
  onNoShow,
}: {
  ticket: Ticket
  next: Ticket | null
  calledAgain: boolean
  now: number
  busy: Busy
  onDone: () => void
  onCallAgain: () => void
  onTransfer: () => void
  onNoShow: () => void
}) {
  const status = ticket.checkedInAt
    ? { label: "Checked in", className: "bg-success text-[#3B4A00]" }
    : calledAgain
      ? { label: "Called again", className: "bg-warning text-[#6B4A00]" }
      : { label: "Called · waiting to check in", className: "bg-lime text-ink" }
  const sinceCall = elapsed(ticket.calledAt, now)
  const waited = ticket.calledAt
    ? Math.max(0, Math.round((new Date(ticket.calledAt).getTime() - new Date(ticket.joinedAt).getTime()) / 60_000))
    : minutesSince(ticket.joinedAt, now)
  const disabled = busy !== null

  return (
    <section className={cn(panel, "bg-graphite px-6 py-8 text-white sm:px-10 sm:py-9")} aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={cn("rounded-full px-4 py-2 text-[0.9375rem] font-semibold", status.className)}>{status.label}</span>
        <span className="text-[0.9375rem] text-[#B9BDC7]">
          {calledAgain && !ticket.checkedInAt ? "Called again" : "Called"} {sinceCall} ago
        </span>
      </div>

      <div className="mt-8 flex flex-col gap-1">
        <span className="text-base text-[#B9BDC7]">Now serving</span>
        <span className="text-[5.5rem] font-semibold leading-[0.95] tracking-[-0.04em] text-lime sm:text-[9.25rem]">
          {ticket.displayNumber}
        </span>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-[#3A3D46] pt-5">
        {[
          ["Name", ticket.name],
          ["Joined", "Joined online"],
          ["Waited", `${waited} min`],
        ].map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-[0.8125rem] text-[#B9BDC7]">{label}</dt>
            <dd className="truncate text-[1.125rem] font-semibold sm:text-xl">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto flex flex-wrap gap-2.5 pt-8">
        <button
          type="button"
          onClick={onDone}
          disabled={disabled}
          className="flex h-[60px] items-center gap-3 rounded-full bg-lime pl-6 pr-2.5 text-[1.0625rem] font-semibold text-ink disabled:opacity-60"
        >
          {next ? `Done, call ${next.displayNumber}` : "Done"}
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-lime">
            {busy === "done" ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
          </span>
        </button>
        <SecondaryButton onClick={onCallAgain} disabled={disabled || ticket.status !== "called"} busy={busy === "again"}>
          Call again
        </SecondaryButton>
        <SecondaryButton onClick={onTransfer} disabled={disabled} busy={busy === "transfer"}>
          Transfer
        </SecondaryButton>
        <SecondaryButton onClick={onNoShow} disabled={disabled} busy={busy === "noshow"} className="bg-error text-[#8A2418]">
          No-show
        </SecondaryButton>
      </div>
    </section>
  )
}

function SecondaryButton({
  children,
  onClick,
  disabled,
  busy,
  className,
}: {
  children: React.ReactNode
  onClick: () => void
  disabled: boolean
  busy: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-[60px] items-center gap-2 rounded-full bg-white px-6 text-[1.0625rem] font-semibold text-ink disabled:opacity-60",
        className,
      )}
    >
      <Spin show={busy} />
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- Paused

export function PausedPanel({ counterName, busy, onResume }: { counterName: string; busy: Busy; onResume: () => void }) {
  return (
    <section className={cn(panel, "items-center justify-center gap-4 bg-mist px-6 py-10 text-center")} aria-live="polite">
      <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-ink text-white" aria-hidden="true">
        <Pause className="h-7 w-7" fill="currentColor" />
      </span>
      <h1 className="text-[2.25rem] font-medium leading-[1.1] tracking-[-0.02em] sm:text-[2.75rem]">{counterName} is paused</h1>
      <p className="max-w-[420px] text-base text-slate">No one will be sent here. Waiting customers go to the next free counter.</p>
      <button
        type="button"
        onClick={onResume}
        disabled={busy !== null}
        className="mt-2 flex h-[60px] items-center gap-2 rounded-full bg-ink px-8 text-[1.0625rem] font-semibold text-white disabled:opacity-60"
      >
        <Spin show={busy === "pause"} />
        Resume counter
      </button>
    </section>
  )
}
