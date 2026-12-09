import { z } from "zod"

export const Id = z.string().min(1)
export const IsoDateTime = z.string().datetime({ offset: true })
export const Ok = z.object({ ok: z.literal(true) })

/** Owner runs the business; managers also edit queues and see reports; staff call and serve. */
export const Role = z.enum(["owner", "manager", "staff"])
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

/** The kinds of place picked in setup; they only change copy and defaults. */
export const BusinessKind = z.enum(["clinic", "bank", "government", "salon", "restaurant", "other"])
export type BusinessKind = z.infer<typeof BusinessKind>

export const Business = z.object({
  id: Id,
  name: z.string(),
  slug: z.string(),
  kind: BusinessKind,
  address: z.string(),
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
  /** How many places a customer on the almost screen may step back, once. */
  moveBackPlaces: z.number().int().min(1).max(10),
  /** The wait the owner aims for; the overview compares the average against it. */
  targetWaitMinutes: z.number().int().min(1).max(240),
  /** Web push turn alerts for customers who allow them (sent from session 7). */
  pushAlerts: z.boolean(),
  /** A chime on the counter screen when a called customer checks in. */
  counterSound: z.boolean(),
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
  /** Expected minutes per customer, used for wait estimates until today's real average exists. */
  serviceMinutes: z.number().int().min(1).max(120),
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
  /** When the customer tapped "I'm here" after being called. */
  checkedInAt: IsoDateTime.nullable(),
  servedAt: IsoDateTime.nullable(),
})
export type Ticket = z.infer<typeof Ticket>

/** A queue with today's tickets, waiting ones first in queue order. */
export const QueueWithTickets = Queue.extend({
  tickets: z.array(Ticket),
  /** Average minutes from joining to being called today; null before the first call. */
  averageWaitMinutes: z.number().int().nonnegative().nullable(),
})
export type QueueWithTickets = z.infer<typeof QueueWithTickets>

/** What anyone with the join link may see about a queue. No names. */
export const PublicQueue = z.object({
  id: Id,
  slug: z.string(),
  name: z.string(),
  businessName: z.string(),
  /** The venue page (service picker) this queue belongs to. */
  venueSlug: z.string(),
  welcomeMessage: z.string(),
  isOpen: z.boolean(),
  isFull: z.boolean(),
  waitingCount: z.number().int().nonnegative(),
  nowServing: z.string().nullable(),
  /** Minutes someone joining now can expect to wait. */
  estimatedWaitMinutes: z.number().int().nonnegative(),
  /** When a closed queue next opens, from the opening hours; null if unknown. */
  opensAt: IsoDateTime.nullable(),
})
export type PublicQueue = z.infer<typeof PublicQueue>

/** A venue (business) and the services people can queue for there. */
export const PublicVenue = z.object({
  slug: z.string(),
  name: z.string(),
  welcomeMessage: z.string(),
  isOpen: z.boolean(),
  waitingCount: z.number().int().nonnegative(),
  queues: z.array(PublicQueue),
})
export type PublicVenue = z.infer<typeof PublicVenue>

/**
 * Which customer screen a ticket shows. Computed in core from the status,
 * position and settings, so every client draws the same state.
 */
export const TicketStage = z.enum([
  "waiting",
  "almost",
  "your_turn",
  "checked_in",
  "missed",
  "served",
  "left",
])
export type TicketStage = z.infer<typeof TicketStage>

/** The ticket holder's own view. Position is computed, never stored. */
export const PublicTicket = z.object({
  token: z.string(),
  queueId: Id,
  queueSlug: z.string(),
  queueName: z.string(),
  businessName: z.string(),
  venueSlug: z.string(),
  displayNumber: z.string(),
  name: z.string(),
  status: TicketStatus,
  stage: TicketStage,
  position: z.number().int().positive().nullable(),
  peopleAhead: z.number().int().nonnegative().nullable(),
  waitingCount: z.number().int().nonnegative(),
  nowServing: z.string().nullable(),
  /** Minutes until this ticket is called; null unless waiting. */
  estimatedWaitMinutes: z.number().int().nonnegative().nullable(),
  /** Minutes someone joining the back of the queue now would wait (the rejoin preview). */
  rejoinWaitMinutes: z.number().int().nonnegative(),
  /** The position at which the customer is told it is almost their turn. */
  almostTurnPosition: z.number().int().positive(),
  joinedAt: IsoDateTime,
  calledAt: IsoDateTime.nullable(),
  /** Deadline to check in after being called; null unless called. */
  holdExpiresAt: IsoDateTime.nullable(),
  checkedInAt: IsoDateTime.nullable(),
  servedAt: IsoDateTime.nullable(),
  /** Set once a missed ticket has been rejoined: the new ticket's token. */
  replacedByToken: z.string().nullable(),
  feedbackGiven: z.boolean(),
  /** The counter the customer was called to; null until called or if none was named. */
  counterName: z.string().nullable(),
  /** Whether "move back" is offered: waiting, not moved before, and someone is behind. */
  canMoveBack: z.boolean(),
  /** How many places a move back steps. */
  moveBackPlaces: z.number().int().positive(),
  /**
   * The server's web push (VAPID) public key, to subscribe this ticket to turn alerts.
   * Null when the business has turned alerts off or the server cannot send push.
   */
  pushKey: z.string().nullable(),
})
export type PublicTicket = z.infer<typeof PublicTicket>

export const Counter = z.object({
  id: Id,
  businessId: Id,
  name: z.string(),
  queueIds: z.array(Id),
  isActive: z.boolean(),
  /** A paused counter takes no new calls. */
  isPaused: z.boolean(),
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
  lastActiveAt: IsoDateTime.nullable(),
  /** `/invite/<token>` while the invite is open; the owner copies it and sends it to the person. */
  invitePath: z.string().nullable(),
})
export type Staff = z.infer<typeof Staff>
