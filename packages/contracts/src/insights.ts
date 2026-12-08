import { z } from "zod"
import { Id, IsoDateTime } from "./common"

/** Today, the last 7 days or the last 30 days (the overview's Today / Week / Month). */
export const AnalyticsRange = z.enum(["today", "7d", "30d"])
export type AnalyticsRange = z.infer<typeof AnalyticsRange>

export const AnalyticsQuery = z.object({ range: AnalyticsRange.default("today") })

const Count = z.number().int().nonnegative()

/** The same figures for the period just before, for "+18 vs last week". */
const PeriodTotals = z.object({
  served: Count,
  avgWaitMinutes: z.number().nonnegative().nullable(),
})

export const LiveCounter = z.object({
  counterId: Id,
  name: z.string(),
  staffName: z.string().nullable(),
  /** The ticket called to this counter right now, if any. */
  nowServing: z.string().nullable(),
  status: z.enum(["serving", "free", "paused", "offline"]),
})

export const LiveQueue = z.object({
  queueId: Id,
  name: z.string(),
  isOpen: z.boolean(),
  waiting: Count,
  /** Busy when the line is longer than a few people per open counter; quiet when empty. */
  status: z.enum(["busy", "open", "quiet", "closed"]),
})

export const AnalyticsOverview = z.object({
  range: AnalyticsRange,
  businessName: z.string(),
  served: Count,
  /** Average minutes from joining to being called; null before anyone was called. */
  avgWaitMinutes: z.number().nonnegative().nullable(),
  noShows: Count,
  /** No-shows as a whole percentage of tickets that were called. */
  noShowRate: z.number().int().min(0).max(100),
  waitingNow: Count,
  openQueues: Count,
  previous: PeriodTotals,
  /** Tickets joined per local hour of the day, over the range. */
  customersPerHour: z.array(z.object({ hour: z.number().int().min(0).max(23), count: Count })),
  /** The local hour with the longest average wait, if anyone waited. */
  peakWait: z.object({ hour: z.number().int().min(0).max(23), minutes: z.number().int().nonnegative() }).nullable(),
  targetWaitMinutes: z.number().int().positive(),
  rating: z.object({
    average: z.number().min(0).max(5).nullable(),
    count: Count,
    tags: z.array(z.object({ tag: z.string(), count: Count })),
  }),
  liveCounters: z.array(LiveCounter),
  liveQueues: z.array(LiveQueue),
  updatedAt: IsoDateTime,
})
export type AnalyticsOverview = z.infer<typeof AnalyticsOverview>
export const AnalyticsOverviewResponse = z.object({ overview: AnalyticsOverview })

export const DisplayParams = z.object({ businessId: Id })
export const DisplayQuery = z.object({ key: z.string().min(1) })
export const DisplayView = z.object({
  businessName: z.string(),
  /** The venue page customers can open to join, `/v/:venueSlug`. */
  venueSlug: z.string(),
  /** Newest call first, across every queue. The first one is "Just called". */
  nowServing: z.array(
    z.object({
      displayNumber: z.string(),
      queueName: z.string(),
      counterName: z.string().nullable(),
      calledAt: IsoDateTime,
    }),
  ),
  /** The next few waiting tickets across queues, in the order they joined. */
  upNext: z.array(z.object({ displayNumber: z.string(), queueName: z.string() })),
  queues: z.array(z.object({ id: Id, name: z.string(), isOpen: z.boolean(), waiting: Count })),
  averageWaitMinutes: z.number().int().nonnegative().nullable(),
  updatedAt: IsoDateTime,
})
export type DisplayView = z.infer<typeof DisplayView>
export const DisplayResponse = z.object({ display: DisplayView })
