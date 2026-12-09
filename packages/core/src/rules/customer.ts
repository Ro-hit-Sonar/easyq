import type { Settings, TicketStage } from "@easyq/contracts"
import type { TicketRecord } from "../ports"
import { wallTime, zonedTimeToUtc } from "../time"

/** Minutes per customer assumed until a queue has served someone today. */
export const DEFAULT_SERVICE_MINUTES = 5

/** How many of today's most recent services the average looks at. */
const SERVICE_SAMPLE = 10

/**
 * The customer screen for a ticket.
 * Waiting tickets at or above the business's "almost" position get the almost screen;
 * a called ticket is "your turn" until the customer checks in.
 */
export function ticketStage(
  ticket: Pick<TicketRecord, "status" | "checkedInAt">,
  position: number | null,
  almostTurnPosition: number,
): TicketStage {
  switch (ticket.status) {
    case "waiting":
      return position !== null && position <= almostTurnPosition ? "almost" : "waiting"
    case "called":
      return ticket.checkedInAt ? "checked_in" : "your_turn"
    case "serving":
      return "checked_in"
    case "served":
      return "served"
    case "missed":
    case "no_show":
      return "missed"
    case "left":
      return "left"
  }
}

/** Only a missed turn can be rejoined, and only once. */
export function canRejoin(ticket: Pick<TicketRecord, "status" | "replacedById">): boolean {
  return (ticket.status === "missed" || ticket.status === "no_show") && ticket.replacedById === null
}

/** When the hold on a called ticket runs out. */
export function holdExpiresAt(calledAt: Date | null, holdTimeSeconds: number): Date | null {
  return calledAt ? new Date(calledAt.getTime() + holdTimeSeconds * 1000) : null
}

/**
 * Average minutes from call to served over today's most recent services,
 * falling back to the queue's expected minutes (or DEFAULT_SERVICE_MINUTES) when nobody has been served yet.
 */
export function averageServiceMinutes(today: TicketRecord[], fallback = DEFAULT_SERVICE_MINUTES): number {
  const durations = today
    .filter((t) => t.status === "served" && t.calledAt && t.servedAt)
    .sort((a, b) => b.servedAt!.getTime() - a.servedAt!.getTime())
    .slice(0, SERVICE_SAMPLE)
    .map((t) => (t.servedAt!.getTime() - t.calledAt!.getTime()) / 60_000)
  if (durations.length === 0) return fallback
  const avg = durations.reduce((sum, d) => sum + d, 0) / durations.length
  return Math.max(1, avg)
}

/** Minutes until someone with `peopleAhead` in front of them is called. */
export function estimateWaitMinutes(peopleAhead: number, averageMinutes: number): number {
  return Math.ceil(peopleAhead * averageMinutes)
}

/**
 * The next time the opening hours say the business opens, after `now`.
 * Null when no opening hours are set.
 */
export function nextOpening(hours: Settings["openingHours"], now: Date, timeZone: string): Date | null {
  if (hours.length === 0) return null
  const today = wallTime(now, timeZone)
  const base = Date.UTC(today.year, today.month - 1, today.day)

  for (let offset = 0; offset <= 7; offset++) {
    const day = new Date(base + offset * 86_400_000)
    const weekday = day.getUTCDay()
    const opens = hours
      .filter((h) => h.day === weekday)
      .map((h) => {
        const [hour, minute] = h.open.split(":").map(Number) as [number, number]
        return zonedTimeToUtc(
          { year: day.getUTCFullYear(), month: day.getUTCMonth() + 1, day: day.getUTCDate(), hour, minute },
          timeZone,
        )
      })
      .filter((d) => d > now)
      .sort((a, b) => a.getTime() - b.getTime())
    if (opens[0]) return opens[0]
  }
  return null
}

/** The ticket most recently called to a counter and not yet finished. */
export function latestCalled(tickets: TicketRecord[]): TicketRecord | null {
  let latest: TicketRecord | null = null
  for (const t of tickets) {
    if ((t.status === "called" || t.status === "serving") && t.calledAt) {
      if (!latest || t.calledAt > latest.calledAt!) latest = t
    }
  }
  return latest
}

/**
 * Which in-page alert a stage change deserves: "almost" when the customer reaches the almost
 * position, "turn" when they are called. Nothing on the first load (prev null) or any other change.
 */
export function turnAlert(prev: TicketStage | null, next: TicketStage): "almost" | "turn" | null {
  if (prev === null || prev === next) return null
  if (next === "your_turn") return "turn"
  if (next === "almost" && prev === "waiting") return "almost"
  return null
}

/** "1st", "2nd", "3rd", "4th", "11th", "22nd". */
export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`
}

/** "2 minutes", "1 minute", "45 seconds": the hold time in words. */
export function holdTimeWords(seconds: number): string {
  if (seconds < 60 || seconds % 60 !== 0) return `${seconds} seconds`
  const minutes = seconds / 60
  return minutes === 1 ? "1 minute" : `${minutes} minutes`
}
