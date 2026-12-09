import { z } from "zod"
import { IsoDateTime } from "./common"

export const HealthResponse = z.object({
  status: z.literal("ok"),
  /** The API reached the database. */
  database: z.literal("ok"),
  time: IsoDateTime,
})

/** What one run of the minute job did. */
export const JobTickResponse = z.object({
  /** Called tickets whose hold ran out and are now missed. */
  expired: z.number().int(),
  /** People called to a counter in their place. */
  called: z.number().int(),
  /** What the demo simulation did this minute (zero outside the demo). */
  demo: z.object({
    joined: z.number().int(),
    called: z.number().int(),
    served: z.number().int(),
    noShows: z.number().int(),
    left: z.number().int(),
  }),
})
