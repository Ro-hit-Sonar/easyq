import { FEEDBACK_TAGS } from "@easyq/contracts"
import type { Random } from "../ports"

/**
 * The demo clinic's traffic model. One set of numbers drives both the two months of history
 * (`pnpm db:seed:demo`) and the live simulation in the minute job, so today's bar on the
 * overview chart looks like every other day.
 */

/** Customers a weekday brings, about 185 a day: two months come to about 11,000 tickets. */
export const DEMO_TICKETS_PER_DAY = 185

/** Relative arrivals by local hour: open 24 h, with morning (9–12) and evening (17–20) peaks. */
const HOURLY = [
  0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.8, 1.0, 1.3, 1.8, 2.0, 1.9, 1.5, 1.2, 1.1, 1.1, 1.3, 1.7, 1.9, 1.8, 1.4, 1.0, 0.8, 0.7,
] as const
const HOURLY_SUM = HOURLY.reduce((a, b) => a + b, 0)

/** Sunday … Saturday: quieter weekends. Averages to 1 over a week. */
const WEEKDAY = [0.65, 1.1, 1.08, 1.05, 1.05, 1.07, 1.0] as const
const WEEKDAY_MEAN = WEEKDAY.reduce((a, b) => a + b, 0) / 7

/** Share of arrivals per service, by position: General consultation, Lab tests, Pharmacy, then any others. */
const QUEUE_SHARES = [0.45, 0.3, 0.25] as const

/** People waiting across the clinic: the simulation keeps it between these. */
export const DEMO_WAITING_FLOOR = 8
export const DEMO_WAITING_CAP = 15

/** About 4% of called customers never show up. */
export const NO_SHOW_RATE = 0.04
/** Chance a waiting customer gives up in any one minute; about 2% of tickets end this way. */
export const LEAVE_PER_MINUTE = 0.0003
/** About 3,000 ratings for about 10,500 served. */
export const FEEDBACK_RATE = 0.29

/** Expected arrivals across the whole business in one local hour. */
export function arrivalsPerHour(hour: number, weekday: number): number {
  const h = HOURLY[((hour % 24) + 24) % 24]!
  const w = WEEKDAY[((weekday % 7) + 7) % 7]!
  return (DEMO_TICKETS_PER_DAY * h * w) / (HOURLY_SUM * WEEKDAY_MEAN)
}

/** The fraction of arrivals that go to the queue at `index` of `count` queues. */
export function queueShare(index: number, count: number): number {
  const raw = Array.from({ length: count }, (_, i) => QUEUE_SHARES[i] ?? 0.1)
  const total = raw.reduce((a, b) => a + b, 0)
  return raw[index]! / total
}

/**
 * How many people one queue keeps waiting: counters only call while the line is above `floor`,
 * new arrivals stop at `cap`. Across the queues the floors add up to about 8 and the caps to about 15.
 */
export function waitingBounds(index: number, count: number): { floor: number; cap: number } {
  const share = queueShare(index, count)
  return {
    floor: Math.max(1, Math.round(DEMO_WAITING_FLOOR * share)),
    cap: Math.max(2, Math.round(DEMO_WAITING_CAP * share)),
  }
}

/** A Poisson-distributed count with the given mean (Knuth; means here are well under 1). */
export function poisson(random: Random, mean: number): number {
  if (mean <= 0) return 0
  const limit = Math.exp(-mean)
  let k = 0
  let p = random()
  while (p > limit) {
    k++
    p *= random()
  }
  return k
}

/** A stable number in [0, 1) for a string, so each simulated ticket's fate is fixed once it exists. */
export function unitHash(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

/** Whether this simulated customer will be a no-show (fixed per ticket). */
export const willNoShow = (ticketId: string) => unitHash(`${ticketId}:no-show`) < NO_SHOW_RATE

/** Minutes this customer spends at the counter: the queue's usual time, ±40%, at least 1. */
export function serviceMinutesFor(ticketId: string, queueServiceMinutes: number): number {
  return Math.max(1, Math.round(queueServiceMinutes * (0.6 + 0.8 * unitHash(`${ticketId}:service`))))
}

const FIRST = [
  "Aarav", "Aditi", "Akash", "Ananya", "Arjun", "Bhavna", "Chetan", "Deepa", "Dev", "Divya",
  "Farhan", "Gauri", "Harsh", "Isha", "Jaya", "Kabir", "Kavya", "Lakshmi", "Manav", "Meera",
  "Mohit", "Nandini", "Nikhil", "Pooja", "Rahul", "Rhea", "Rohan", "Sahil", "Sana", "Shreya",
  "Siddharth", "Simran", "Tanvi", "Tarun", "Uma", "Varun", "Vidya", "Yash", "Zara", "Zoya",
] as const
const LAST = [
  "Agarwal", "Bhat", "Chopra", "Das", "D'Souza", "Ghosh", "Iyer", "Jain", "Joshi", "Kapoor",
  "Khan", "Kulkarni", "Malhotra", "Menon", "Mishra", "Nair", "Pandey", "Patel", "Pillai", "Reddy",
  "Saxena", "Sen", "Sharma", "Shetty", "Singh", "Sinha", "Thomas", "Varma", "Verma", "Yadav",
] as const
const FIRST_SET = new Set<string>(FIRST)
const LAST_SET = new Set<string>(LAST)

/** A believable customer name. */
export function demoName(random: Random): string {
  return `${FIRST[Math.floor(random() * FIRST.length)]} ${LAST[Math.floor(random() * LAST.length)]}`
}

/** True for names the simulation makes up; it only checks in, serves or walks away its own customers. */
export function isSimulatedName(name: string): boolean {
  const [first, ...rest] = name.split(" ")
  return rest.length === 1 && FIRST_SET.has(first!) && LAST_SET.has(rest[0]!)
}

const GOOD_TAGS = FEEDBACK_TAGS.filter((t) => t !== "Took too long" && t !== "Confusing")
const BAD_TAGS = ["Took too long", "Confusing"] as const
const GOOD_COMMENTS = [
  "Didn't have to stand around.",
  "Loved getting the alert on my phone.",
  "Very smooth, thank you!",
  "Could sit in the café while I waited.",
  "Quick and well organised.",
  "Staff were really kind.",
]
const BAD_COMMENTS = ["Waited longer than the estimate.", "Wasn't sure which counter to go to.", "Busy evening, slow today."]

/** A rating around 4.5, with tags that match it and sometimes a short comment. */
export function demoFeedback(random: Random): { rating: number; tags: string[]; comment?: string } {
  const r = random()
  const rating = r < 0.62 ? 5 : r < 0.89 ? 4 : r < 0.96 ? 3 : r < 0.99 ? 2 : 1
  const pool: readonly string[] = rating >= 4 ? GOOD_TAGS : BAD_TAGS
  const tags = pool.filter(() => random() < 0.35)
  const comments = rating >= 4 ? GOOD_COMMENTS : BAD_COMMENTS
  const comment = random() < 0.4 ? comments[Math.floor(random() * comments.length)] : undefined
  return { rating, tags, ...(comment ? { comment } : {}) }
}

/** A small, fast, seedable generator (mulberry32) for repeatable demo data. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
