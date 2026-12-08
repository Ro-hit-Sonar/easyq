import { z } from "zod"
import { Id, IsoDateTime } from "./common"

export const AnalyticsRange = z.enum(["today", "7d", "30d", "60d"])
export type AnalyticsRange = z.infer<typeof AnalyticsRange>

export const AnalyticsQuery = z.object({ range: AnalyticsRange.default("today") })

export const AnalyticsOverview = z.object({
  range: AnalyticsRange,
  served: z.number().int().nonnegative(),
  avgWaitMinutes: z.number().nonnegative().nullable(),
  noShows: z.number().int().nonnegative(),
  customersPerHour: z.array(
    z.object({ hour: z.number().int().min(0).max(23), count: z.number().int().nonnegative() }),
  ),
  liveCounters: z.array(
    z.object({
      counterId: Id,
      name: z.string(),
      staffName: z.string().nullable(),
      nowServing: z.string().nullable(),
    }),
  ),
})
export const AnalyticsOverviewResponse = z.object({ overview: AnalyticsOverview })

export const DisplayParams = z.object({ businessId: Id })
export const DisplayQuery = z.object({ key: z.string().min(1) })
export const DisplayView = z.object({
  businessName: z.string(),
  queues: z.array(
    z.object({
      id: Id,
      name: z.string(),
      nowServing: z.array(z.object({ displayNumber: z.string(), counterName: z.string().nullable() })),
      upNext: z.array(z.string()),
    }),
  ),
  updatedAt: IsoDateTime,
})
export const DisplayResponse = z.object({ display: DisplayView })
