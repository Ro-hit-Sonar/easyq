import { z } from "zod"

export const Id = z.string().min(1)
export const IsoDateTime = z.string().datetime({ offset: true })
export const Ok = z.object({ ok: z.literal(true) })

export const Role = z.enum(["owner", "staff"])
export type Role = z.infer<typeof Role>

export const TicketStatus = z.enum([
  "waiting",
  "called",
  "serving",
  "served",
  "no_show",
  "missed",
  "left",
])
export type TicketStatus = z.infer<typeof TicketStatus>

/** Statuses that still hold a place in the queue. */
export const ACTIVE_TICKET_STATUSES = ["waiting", "called", "serving"] as const

export const Business = z.object({
  id: Id,
  name: z.string(),
  slug: z.string(),
  timezone: z.string(),
  isDemo: z.boolean(),
  createdAt: IsoDateTime,
})
export type Business = z.infer<typeof Business>

const Time = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM")

export const OpeningHours = z.object({
  day: z.number().int().min(0).max(6),
  open: Time,
  close: Time,
})

export const Settings = z.object({
  holdTimeSeconds: z.number().int().min(30).max(3600),
  almostTurnPosition: z.number().int().min(1).max(20),
  maxQueueSize: z.number().int().min(1).max(1000).nullable(),
  openingHours: z.array(OpeningHours),
  welcomeMessage: z.string().max(280),
})
export type Settings = z.infer<typeof Settings>

export const Queue = z.object({
  id: Id,
  businessId: Id,
  slug: z.string(),
  name: z.string(),
  prefix: z.string().min(1).max(2),
  isOpen: z.boolean(),
  maxSize: z.number().int().positive().nullable(),
  createdAt: IsoDateTime,
})
export type Queue = z.infer<typeof Queue>

/** A ticket as staff see it. The customer's secret token is never included. */
export const Ticket = z.object({
  id: Id,
  queueId: Id,
  number: z.number().int().positive(),
  displayNumber: z.string(),
  name: z.string(),
  status: TicketStatus,
  counterId: Id.nullable(),
  joinedAt: IsoDateTime,
  calledAt: IsoDateTime.nullable(),
  servedAt: IsoDateTime.nullable(),
})
export type Ticket = z.infer<typeof Ticket>

/** A queue with today's tickets, waiting ones first in queue order. */
export const QueueWithTickets = Queue.extend({
  tickets: z.array(Ticket),
})
export type QueueWithTickets = z.infer<typeof QueueWithTickets>

/** What anyone with the join link may see about a queue. No names. */
export const PublicQueue = z.object({
  id: Id,
  slug: z.string(),
  name: z.string(),
  businessName: z.string(),
  welcomeMessage: z.string(),
  isOpen: z.boolean(),
  isFull: z.boolean(),
  waitingCount: z.number().int().nonnegative(),
  nowServing: z.string().nullable(),
})
export type PublicQueue = z.infer<typeof PublicQueue>

/** The ticket holder's own view. Position is computed, never stored. */
export const PublicTicket = z.object({
  token: z.string(),
  queueId: Id,
  queueSlug: z.string(),
  queueName: z.string(),
  displayNumber: z.string(),
  name: z.string(),
  status: TicketStatus,
  position: z.number().int().positive().nullable(),
  peopleAhead: z.number().int().nonnegative().nullable(),
  waitingCount: z.number().int().nonnegative(),
  joinedAt: IsoDateTime,
  calledAt: IsoDateTime.nullable(),
  servedAt: IsoDateTime.nullable(),
})
export type PublicTicket = z.infer<typeof PublicTicket>

export const Counter = z.object({
  id: Id,
  businessId: Id,
  name: z.string(),
  queueIds: z.array(Id),
  isActive: z.boolean(),
})
export type Counter = z.infer<typeof Counter>

export const Staff = z.object({
  id: Id,
  businessId: Id,
  name: z.string(),
  email: z.string().email(),
  role: Role,
  counterId: Id.nullable(),
  status: z.enum(["invited", "active"]),
})
export type Staff = z.infer<typeof Staff>
