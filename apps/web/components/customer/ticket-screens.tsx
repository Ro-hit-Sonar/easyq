"use client"

import { useEffect, useState } from "react"
import { FEEDBACK_TAGS, type PublicTicket } from "@easyq/contracts"
import { ArrowRight, Bell, Check, Footprints, Loader2, Share2, TriangleAlert } from "lucide-react"
import { EasyQLogo } from "@/components/easyq-logo"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Textarea } from "@/components/ui/textarea"
import { clockTime, countdown, minutes, ordinal, people } from "@/lib/customer-format"
import { cn } from "@/lib/utils"
import { AheadBar, Cta, CustomerHeader, CustomerNote, CustomerPage, FinePrint, Footer, StagePill, StatTile } from "./kit"
import { TurnAlertsCard } from "./turn-alerts"

/** Run an action; the page shows errors and refreshes the ticket. */
type Action = () => Promise<void>

function useBusy(action: Action) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }
  return [busy, run] as const
}

function Spinner({ show }: { show: boolean }) {
  return show ? <Loader2 className="h-4 w-4 animate-spin" /> : null
}

function LeaveButton({ ticket, onLeave }: { ticket: PublicTicket; onLeave: Action }) {
  const [busy, leave] = useBusy(onLeave)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Cta tone="danger" size="md" disabled={busy}>
          <Spinner show={busy} />
          Leave queue
        </Cta>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-[360px] rounded-card">
        <AlertDialogHeader>
          <AlertDialogTitle>Leave the queue?</AlertDialogTitle>
          <AlertDialogDescription>
            You&apos;ll give up {ticket.displayNumber}. If you join again you go to the back of the line.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Stay in line</AlertDialogCancel>
          <AlertDialogAction className="rounded-full bg-[#8A2418] hover:bg-[#8A2418]/90" onClick={() => void leave()}>
            Leave queue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ---------------------------------------------------------------- Flow 3 · Your ticket

export function WaitingScreen({ ticket, onLeave, onShare }: { ticket: PublicTicket; onLeave: Action; onShare: () => void }) {
  const ahead = ticket.peopleAhead ?? 0
  return (
    <CustomerPage className="gap-3.5">
      <CustomerHeader right={<StagePill tone="waiting">Waiting</StagePill>} />

      <section className="flex flex-col gap-[18px] rounded-panel bg-graphite p-[22px] text-white">
        <div className="flex items-start justify-between">
          <span className="flex flex-col gap-1">
            <span className="text-[0.875rem] text-on-dark">Your ticket</span>
            <span className="text-[4.5rem] font-semibold leading-[0.95] tracking-[-0.03em]">{ticket.displayNumber}</span>
          </span>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lime text-ink" aria-hidden="true">
            <Check className="h-5 w-5" />
          </span>
        </div>
        <span className="text-[0.9375rem] text-[#DADCE2]">
          {ticket.queueName} · {ticket.businessName}
        </span>
        <dl className="grid grid-cols-3 gap-2 border-t border-[#3A3D46] pt-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-on-dark">Position</dt>
            <dd className="text-xl font-semibold">{ordinal(ticket.position ?? 1)}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-on-dark">Est. wait</dt>
            <dd className="text-xl font-semibold">{minutes(ticket.estimatedWaitMinutes ?? 0)}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-on-dark">Now serving</dt>
            <dd className="text-xl font-semibold text-lime">{ticket.nowServing ?? "—"}</dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-2.5 rounded-card bg-white px-5 py-[18px]">
        <span className="text-lg font-semibold">{people(ahead)} ahead of you</span>
        <AheadBar peopleAhead={ahead} />
        <span className="text-[0.875rem] text-slate">Updates on its own, no need to refresh</span>
      </section>

      <CustomerNote>
        Feel free to step out. We&apos;ll alert you when you&apos;re {ordinal(ticket.almostTurnPosition)} in line, and
        again when it&apos;s your turn.
      </CustomerNote>

      <TurnAlertsCard ticket={ticket} />

      <div className="mt-auto grid grid-cols-2 gap-2.5 pt-2">
        <Cta tone="white" size="md" onClick={onShare}>
          <Share2 className="h-[18px] w-[18px]" />
          Share
        </Cta>
        <LeaveButton ticket={ticket} onLeave={onLeave} />
      </div>
    </CustomerPage>
  )
}

// ---------------------------------------------------------------- Flow 4 · Almost your turn

function MoveBackButton({ ticket, onMoveBack }: { ticket: PublicTicket; onMoveBack: Action }) {
  const [busy, moveBack] = useBusy(onMoveBack)
  const places = ticket.moveBackPlaces
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Cta tone="white" size="md" disabled={busy}>
          <Spinner show={busy} />
          Need more time? Move back {places} {places === 1 ? "place" : "places"}
        </Cta>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-[360px] rounded-card">
        <AlertDialogHeader>
          <AlertDialogTitle>Move back {places} {places === 1 ? "place" : "places"}?</AlertDialogTitle>
          <AlertDialogDescription>
            The next {places === 1 ? "person goes" : `${places} people go`} first and you keep {ticket.displayNumber}. You can
            do this once.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Keep my place</AlertDialogCancel>
          <AlertDialogAction className="rounded-full" onClick={() => void moveBack()}>
            Move back
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function AlmostScreen({ ticket, onLeave, onMoveBack }: { ticket: PublicTicket; onLeave: Action; onMoveBack: Action }) {
  const [onMyWay, setOnMyWay] = useState(false)
  const ahead = ticket.peopleAhead ?? 0
  return (
    <CustomerPage className="gap-3.5">
      <CustomerHeader right={<StagePill tone="almost">Almost</StagePill>} />

      <section className="flex flex-col gap-3.5 rounded-panel bg-warning px-[22px] py-[26px]">
        <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-ink text-lime" aria-hidden="true">
          <Footprints className="h-6 w-6" />
        </span>
        <h1 className="text-[2.125rem] font-medium leading-[1.1] tracking-[-0.02em]">Almost your turn</h1>
        <p className="text-[1.0625rem] leading-[1.45] text-[#3D2B00]">
          {ahead === 0 ? "You’re next in line." : `You’re ${ordinal(ticket.position ?? 2)} in line.`} Please head back
          to {ticket.businessName}.
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <StatTile tone="dark" label="Your ticket" value={<span className="text-[1.75rem]">{ticket.displayNumber}</span>} />
        <StatTile label="About" value={<span className="text-[1.75rem]">{minutes(ticket.estimatedWaitMinutes ?? 0)}</span>} />
      </div>

      <section className="flex flex-col gap-2.5 rounded-card bg-white px-5 py-[18px]">
        <span className="text-base font-semibold">
          {ahead === 0 ? "Nobody ahead of you" : `${people(ahead)} ahead of you`}
        </span>
        <AheadBar peopleAhead={ahead} />
        <span className="text-[0.875rem] text-slate">
          {ticket.nowServing ? `Now serving ${ticket.nowServing}` : "The counter will call you next"}
        </span>
      </section>

      <TurnAlertsCard ticket={ticket} />

      <Footer className="items-stretch gap-2.5">
        <Cta tone="lime" onClick={() => setOnMyWay(true)} disabled={onMyWay} aria-pressed={onMyWay}>
          {onMyWay ? (
            <>
              <Check className="h-5 w-5" /> See you soon
            </>
          ) : (
            "I’m on my way"
          )}
        </Cta>
        {ticket.canMoveBack && <MoveBackButton ticket={ticket} onMoveBack={onMoveBack} />}
        <LeaveButton ticket={ticket} onLeave={onLeave} />
      </Footer>
    </CustomerPage>
  )
}

// ---------------------------------------------------------------- Flow 5 · It's your turn

export function YourTurnScreen({ ticket, onCheckIn }: { ticket: PublicTicket; onCheckIn: Action }) {
  const [busy, checkIn] = useBusy(onCheckIn)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const expires = ticket.holdExpiresAt ? new Date(ticket.holdExpiresAt).getTime() : null
  const called = ticket.calledAt ? new Date(ticket.calledAt).getTime() : null
  const total = expires && called ? Math.max(1, (expires - called) / 1000) : null
  const left = expires ? Math.max(0, (expires - now) / 1000) : null
  const share = total && left !== null ? Math.min(1, left / total) : 0
  const holdMinutes = total ? Math.round(total / 60) : null

  return (
    <CustomerPage tone="lime">
      <header className="flex h-10 items-center justify-between">
        <EasyQLogo markClassName="h-[26px] w-[26px]" dot="ink" />
        <span className="text-[0.875rem]">{ticket.businessName}</span>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-[18px] text-center" role="alert">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ink text-lime" aria-hidden="true">
          <Bell className="h-7 w-7 animate-pulse-dot" />
        </span>
        <h1 className="text-[2.5rem] font-medium leading-[1.05] tracking-[-0.02em]">It’s your turn</h1>
        <span className="text-[7rem] font-semibold leading-[0.9] tracking-[-0.04em]">{ticket.displayNumber}</span>
        <span className="flex h-[52px] items-center gap-2.5 rounded-full bg-ink px-[22px] text-lg font-semibold text-white">
          Go to {ticket.counterName ?? "the counter"}
          <ArrowRight className="h-[18px] w-[18px]" />
        </span>
      </div>

      {left !== null && (
        <section className="flex flex-col gap-2.5 rounded-[20px] bg-white/65 px-[18px] py-4">
          <span className="flex justify-between text-[0.9375rem] font-semibold">
            <span>{left > 0 ? "Check in within" : "Time’s up"}</span>
            <span aria-live="off">{countdown(left)}</span>
          </span>
          <span className="h-2 overflow-hidden rounded-full bg-ink/15" aria-hidden="true">
            <span className="block h-full rounded-full bg-ink transition-[width] duration-1000 ease-linear" style={{ width: `${share * 100}%` }} />
          </span>
          <span className="text-caption">
            {left > 0
              ? `After ${holdMinutes} ${holdMinutes === 1 ? "minute" : "minutes"} we’ll call the next person.`
              : "Check in now. If the counter has moved on, you can rejoin the queue."}
          </span>
        </section>
      )}

      <Cta tone="ink" onClick={() => void checkIn()} disabled={busy}>
        <Spinner show={busy} />
        I’m here, check me in
      </Cta>
    </CustomerPage>
  )
}

// ---------------------------------------------------------------- Flow 6 · Checked in

export function CheckedInScreen({ ticket }: { ticket: PublicTicket }) {
  const [done, setDone] = useState(false)
  return (
    <CustomerPage>
      <CustomerHeader right={<StagePill tone="done">Checked in</StagePill>} />

      <div className="flex flex-col items-center gap-3 pb-2 pt-6 text-center">
        <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-success text-[#3B4A00]" aria-hidden="true">
          <Check className="h-8 w-8" />
        </span>
        <h1 className="text-[2rem] font-medium leading-[1.15] tracking-[-0.01em]">You’re checked in</h1>
        <p className="max-w-[300px] text-base leading-[1.45] text-slate">
          {ticket.counterName ? `${ticket.counterName} is ready for you.` : "The counter is ready for you."} Show this
          screen to the staff.
        </p>
      </div>

      <section className="flex flex-col overflow-hidden rounded-panel bg-white">
        <div className="flex flex-col items-center gap-1.5 p-[22px]">
          <span className="text-[0.875rem] text-slate">Ticket</span>
          <span className="text-[5rem] font-semibold leading-[0.95] tracking-[-0.03em]">{ticket.displayNumber}</span>
          <span className="text-[0.9375rem] text-slate">
            {ticket.name} · {ticket.queueName}
          </span>
        </div>
        <dl className="grid grid-cols-2 border-t border-dashed border-[#D4D4D4]">
          <div className="flex flex-col gap-0.5 border-r border-dashed border-[#D4D4D4] px-[22px] py-3.5">
            <dt className="text-xs text-slate">Called</dt>
            <dd className="text-lg font-semibold">{ticket.calledAt ? clockTime(ticket.calledAt) : "—"}</dd>
          </div>
          <div className="flex flex-col gap-0.5 px-[22px] py-3.5">
            <dt className="text-xs text-slate">Checked in</dt>
            <dd className="text-lg font-semibold">{ticket.checkedInAt ? clockTime(ticket.checkedInAt) : "—"}</dd>
          </div>
        </dl>
      </section>

      <Footer>
        {done ? (
          <p className="rounded-2xl bg-white px-4 py-3.5 text-center text-[0.9375rem] leading-snug" role="status">
            Thanks! Once the counter closes your ticket you can rate your visit right here.
          </p>
        ) : (
          <Cta tone="ink" onClick={() => setDone(true)}>
            All done
          </Cta>
        )}
        <FinePrint>Wrong counter? Ask any staff member to transfer you.</FinePrint>
      </Footer>
    </CustomerPage>
  )
}

// ---------------------------------------------------------------- Flow 7 · Missed turn

export function MissedScreen({
  ticket,
  onRejoin,
  onLeaveForToday,
}: {
  ticket: PublicTicket
  onRejoin: Action
  onLeaveForToday: () => void
}) {
  const [busy, rejoin] = useBusy(onRejoin)
  const [askStaff, setAskStaff] = useState(false)
  return (
    <CustomerPage>
      <CustomerHeader right={<StagePill tone="missed">Missed</StagePill>} />

      <div className="flex flex-col gap-3 pb-1 pt-5">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-error text-[#8A2418]" aria-hidden="true">
          <TriangleAlert className="h-7 w-7" />
        </span>
        <h1 className="text-[2rem] font-medium leading-[1.15] tracking-[-0.01em]">You missed your turn</h1>
        <p className="text-base leading-[1.45] text-slate">
          {ticket.calledAt
            ? `We called ${ticket.displayNumber} at ${clockTime(ticket.calledAt)} and held your place for a few minutes.`
            : `${ticket.displayNumber} was called while you were away.`}{" "}
          No worries, you can rejoin.
        </p>
      </div>

      <section className="flex flex-col gap-3.5 rounded-[24px] bg-white p-5">
        <span className="text-[0.875rem] font-semibold">If you rejoin now</span>
        <div className="grid grid-cols-2 gap-2.5">
          <StatTile tone="grey" label="Position" value={ordinal(ticket.waitingCount + 1)} />
          <StatTile tone="grey" label="Est. wait" value={minutes(ticket.rejoinWaitMinutes)} />
        </div>
        <span className="text-caption text-slate">You keep your name. A new ticket number is issued.</span>
      </section>

      {askStaff && (
        <p className="rounded-2xl bg-indigo-100 px-4 py-3.5 text-[0.875rem] leading-snug text-[#1E2A8A]" role="status">
          Show {ticket.displayNumber} to the staff at the counter. They can still serve you if they have a moment.
        </p>
      )}

      <Footer className="items-stretch gap-2.5">
        <Cta tone="lime" onClick={() => void rejoin()} disabled={busy}>
          <Spinner show={busy} />
          Rejoin the queue
        </Cta>
        <Cta tone="white" size="md" onClick={() => setAskStaff(true)}>
          I’m at the counter, ask staff
        </Cta>
        <button type="button" onClick={onLeaveForToday} className="self-center p-2 text-[0.9375rem] font-semibold underline underline-offset-4">
          Leave for today
        </button>
      </Footer>
    </CustomerPage>
  )
}

// ---------------------------------------------------------------- Flow 8 · Feedback

const RATING_LABELS = ["Poor", "Not great", "Okay", "Good", "Great"]

export function FeedbackScreen({
  ticket,
  onSend,
  onSkip,
}: {
  ticket: PublicTicket
  onSend: (feedback: { rating: number; tags: string[]; comment?: string }) => Promise<void>
  onSkip: () => void
}) {
  const [rating, setRating] = useState<number | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [comment, setComment] = useState("")
  const [busy, send] = useBusy(async () => {
    if (rating === null) return
    await onSend({ rating, tags, comment: comment.trim() || undefined })
  })
  const waited =
    ticket.calledAt !== null
      ? Math.max(1, Math.round((new Date(ticket.calledAt).getTime() - new Date(ticket.joinedAt).getTime()) / 60_000))
      : null

  return (
    <CustomerPage className="gap-[18px]">
      <CustomerHeader right={<StagePill tone="done">Served</StagePill>} />

      <div className="flex flex-col gap-1.5 pt-2">
        <h1 className="text-[1.875rem] font-medium leading-[1.15] tracking-[-0.01em]">How was your wait?</h1>
        <span className="text-[0.9375rem] text-slate">
          {ticket.businessName}
          {waited !== null && ` · you waited ${minutes(waited)}`}
        </span>
      </div>

      <div>
        <div role="radiogroup" aria-label="Rate your visit" className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} of 5, ${RATING_LABELS[n - 1]}`}
              onClick={() => setRating(n)}
              className={cn("h-16 rounded-[18px] text-[1.375rem] font-semibold transition-colors", rating === n ? "bg-lime" : "bg-white hover:bg-white/70")}
            >
              {n}
            </button>
          ))}
        </div>
        <span className="mt-2 flex justify-between text-caption text-slate">
          <span>Poor</span>
          <span>Great</span>
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        <span className="text-[0.875rem] font-semibold">What stood out?</span>
        <div className="flex flex-wrap gap-2">
          {FEEDBACK_TAGS.map((tag) => {
            const on = tags.includes(tag)
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={on}
                onClick={() => setTags(on ? tags.filter((t) => t !== tag) : [...tags, tag])}
                className={cn("h-10 rounded-full px-4 text-[0.9375rem] font-medium transition-colors", on ? "bg-ink text-white" : "bg-white text-ink")}
              >
                {tag}
              </button>
            )
          })}
        </div>
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-[0.875rem] font-semibold">
          Anything else? <span className="font-normal text-slate">Optional</span>
        </span>
        <Textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={500}
          placeholder={`Tell ${ticket.businessName} how it went`}
          className="h-[92px] resize-none rounded-field border-0 bg-white px-4 py-3.5 text-base"
        />
      </label>

      <Footer className="gap-1.5">
        <Cta tone="lime" onClick={() => void send()} disabled={busy || rating === null}>
          <Spinner show={busy} />
          Send feedback
        </Cta>
        <button type="button" onClick={onSkip} className="p-2 text-[0.9375rem] font-semibold underline underline-offset-4">
          Skip
        </button>
      </Footer>
    </CustomerPage>
  )
}
