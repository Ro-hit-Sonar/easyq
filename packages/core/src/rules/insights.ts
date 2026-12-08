import type { AnalyticsRange } from "@easyq/contracts"
import type { CounterRecord, FeedbackRecord, TicketRecord } from "../ports"
import { serviceDay, wallTime } from "../time"

/** "2026-12-08" plus `days` (may be negative). */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export interface RangeDays {
  fromDay: string
  toDay: string
  /** The period compared against: the same weekday last week for "today", else the period just before. */
  previousFromDay: string
  previousToDay: string
}

const RANGE_LENGTH: Record<AnalyticsRange, number> = { today: 1, "7d": 7, "30d": 30 }

/** Which service days a range covers, in the business time zone. */
export function rangeDays(range: AnalyticsRange, now: Date, timeZone: string): RangeDays {
  const toDay = serviceDay(now, timeZone)
  const length = RANGE_LENGTH[range]
  const fromDay = addDays(toDay, -(length - 1))
  const shift = range === "today" ? 7 : length
  return { fromDay, toDay, previousFromDay: addDays(fromDay, -shift), previousToDay: addDays(toDay, -shift) }
}

const waitMinutes = (t: Pick<TicketRecord, "joinedAt" | "calledAt">) => (t.calledAt!.getTime() - t.joinedAt.getTime()) / 60_000

export interface Totals {
  served: number
  /** Average minutes from joining to being called, rounded; null if nobody was called. */
  avgWaitMinutes: number | null
  noShows: number
  /** No-shows as a whole percentage of called tickets. */
  noShowRate: number
}

export function summarize(tickets: TicketRecord[]): Totals {
  const called = tickets.filter((t) => t.calledAt)
  const noShows = tickets.filter((t) => t.status === "no_show" || t.status === "missed").length
  const avg = called.length ? called.reduce((sum, t) => sum + waitMinutes(t), 0) / called.length : null
  return {
    served: tickets.filter((t) => t.status === "served").length,
    avgWaitMinutes: avg === null ? null : Math.round(avg),
    noShows,
    noShowRate: called.length ? Math.round((noShows / called.length) * 100) : 0,
  }
}

/** Tickets joined in each local hour of the day (all 24 hours). */
export function customersPerHour(tickets: Pick<TicketRecord, "joinedAt">[], timeZone: string) {
  const counts = Array.from({ length: 24 }, () => 0)
  for (const t of tickets) counts[wallTime(t.joinedAt, timeZone).hour]! += 1
  return counts.map((count, hour) => ({ hour, count }))
}

/** The local hour (by join time) whose called tickets waited longest on average. */
export function peakWait(tickets: TicketRecord[], timeZone: string): { hour: number; minutes: number } | null {
  const byHour = new Map<number, number[]>()
  for (const t of tickets) {
    if (!t.calledAt) continue
    const hour = wallTime(t.joinedAt, timeZone).hour
    byHour.set(hour, [...(byHour.get(hour) ?? []), waitMinutes(t)])
  }
  let peak: { hour: number; minutes: number } | null = null
  for (const [hour, waits] of byHour) {
    const minutes = Math.round(waits.reduce((a, b) => a + b, 0) / waits.length)
    if (!peak || minutes > peak.minutes) peak = { hour, minutes }
  }
  return peak
}

/** Average rating (one decimal), how many, and how often each tag was picked, most picked first. */
export function ratingSummary(feedback: Pick<FeedbackRecord, "rating" | "tags">[]) {
  const tags = new Map<string, number>()
  for (const f of feedback) for (const tag of f.tags) tags.set(tag, (tags.get(tag) ?? 0) + 1)
  const average = feedback.length ? Math.round((feedback.reduce((s, f) => s + f.rating, 0) / feedback.length) * 10) / 10 : null
  return {
    average,
    count: feedback.length,
    tags: [...tags].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)),
  }
}

/** How many waiting per open counter counts as busy. */
export const BUSY_PER_COUNTER = 3

/** A queue's load for the "Live now" card. */
export function queueLoad(isOpen: boolean, waiting: number, openCounters: number): "busy" | "open" | "quiet" | "closed" {
  if (!isOpen) return "closed"
  if (waiting === 0) return "quiet"
  return waiting > BUSY_PER_COUNTER * Math.max(1, openCounters) ? "busy" : "open"
}

/** A counter's state for the "Live now" card and the counters grid. */
export function counterStatus(
  counter: Pick<CounterRecord, "isActive" | "isPaused">,
  hasCustomer: boolean,
): "serving" | "free" | "paused" | "offline" {
  if (!counter.isActive) return "offline"
  if (hasCustomer) return "serving"
  return counter.isPaused ? "paused" : "free"
}
