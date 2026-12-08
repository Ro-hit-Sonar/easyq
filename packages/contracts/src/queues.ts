import { z } from "zod"
import { Id, Queue, QueueWithTickets, Ticket } from "./common"

export const QueueParams = z.object({ id: Id })

export const ListQueuesResponse = z.object({ queues: z.array(QueueWithTickets) })

export const CreateQueueBody = z.object({
  name: z.string().trim().min(1, "Queue name is required").max(60),
  maxSize: z.number().int().positive().max(1000).nullable().optional(),
})

export const UpdateQueueBody = z
  .object({
    name: z.string().trim().min(1).max(60),
    isOpen: z.boolean(),
    maxSize: z.number().int().positive().max(1000).nullable(),
  })
  .partial()

export const QueueResponse = z.object({ queue: Queue })

export const CallNextBody = z.object({ counterId: Id.optional() })
export const CallNextResponse = z.object({ ticket: Ticket.nullable() })
