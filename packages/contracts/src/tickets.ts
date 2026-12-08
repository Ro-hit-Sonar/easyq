import { z } from "zod"
import { Id, Ticket } from "./common"

export const TicketParams = z.object({ id: Id })
export const StaffTicketResponse = z.object({ ticket: Ticket })
export const TransferBody = z.object({ queueId: Id })
