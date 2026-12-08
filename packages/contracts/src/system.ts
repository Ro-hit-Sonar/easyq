import { z } from "zod"
import { IsoDateTime } from "./common"

export const HealthResponse = z.object({
  status: z.literal("ok"),
  time: IsoDateTime,
})
