import { z } from "zod"
import { IsoDateTime } from "./common"

export const HealthResponse = z.object({
  status: z.literal("ok"),
  time: IsoDateTime,
})

/** What one run of the minute job did. */
export const JobTickResponse = z.object({
  /** Called tickets whose hold ran out and are now missed. */
  expired: z.number().int(),
  /** People called to a counter in their place. */
  called: z.number().int(),
})
