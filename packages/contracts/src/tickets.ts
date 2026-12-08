import { z } from "zod"
import { Id, Ticket } from "./common"

export const TicketParams = z.object({ id: Id })
export const StaffTicketResponse = z.object({ ticket: Ticket })
/** Send a ticket to another counter (stays called) or another queue (back to waiting, keeps its place). */
export const TransferBody = z
  .object({ queueId: Id.optional(), counterId: Id.optional() })
  .refine((b) => (b.queueId === undefined) !== (b.counterId === undefined), "Choose a counter or a queue")
