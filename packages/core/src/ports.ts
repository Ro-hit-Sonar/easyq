import type { Settings, TicketStatus } from "@easyq/contracts"

export interface BusinessRecord {
  id: string
  name: string
  slug: string
  timezone: string
  isDemo: boolean
  settings: Settings
  createdAt: Date
}

export interface QueueRecord {
  id: string
  businessId: string
  slug: string
  name: string
  prefix: string
  isOpen: boolean
  maxSize: number | null
  createdAt: Date
}

export interface TicketRecord {
  id: string
  /** Secret the customer holds; the only way to read or act on the ticket publicly. */
  token: string
  businessId: string
  queueId: string
  /** Local calendar day (YYYY-MM-DD, business time zone) the number belongs to. */
  serviceDay: string
  number: number
  name: string
  status: TicketStatus
  counterId: string | null
  joinedAt: Date
  calledAt: Date | null
  /** When the customer tapped "I'm here" after being called. */
  checkedInAt: Date | null
  servedAt: Date | null
  endedAt: Date | null
  /** Set when a missed ticket is rejoined: the id of the new ticket. */
  replacedById: string | null
  /** When the customer used their one "move back". */
  movedBackAt: Date | null
}

export type TicketPatch = Partial<
  Pick<
    TicketRecord,
    | "status"
    | "counterId"
    | "calledAt"
    | "checkedInAt"
    | "servedAt"
    | "endedAt"
    | "queueId"
    | "number"
    | "joinedAt"
    | "replacedById"
    | "movedBackAt"
  >
>

export interface CounterRecord {
  id: string
  businessId: string
  name: string
  /** Queues this counter calls from. */
  queueIds: string[]
  isActive: boolean
  isPaused: boolean
  createdAt: Date
}
export type CounterPatch = Partial<Pick<CounterRecord, "name" | "queueIds" | "isActive" | "isPaused">>

export interface FeedbackRecord {
  id: string
  businessId: string
  queueId: string
  ticketId: string
  rating: number
  tags: string[]
  comment: string | null
  createdAt: Date
}
export type QueuePatch = Partial<Pick<QueueRecord, "name" | "isOpen" | "maxSize">>

export interface BusinessRepository {
  findById(id: string): Promise<BusinessRecord | null>
  findBySlug(slug: string): Promise<BusinessRecord | null>
  create(record: BusinessRecord): Promise<BusinessRecord>
}

export interface QueueRepository {
  listByBusiness(businessId: string): Promise<QueueRecord[]>
  findById(id: string): Promise<QueueRecord | null>
  findBySlug(slug: string): Promise<QueueRecord | null>
  create(record: QueueRecord): Promise<QueueRecord>
  update(id: string, patch: QueuePatch): Promise<QueueRecord>
  delete(id: string): Promise<void>
}

export interface TicketRepository {
  findById(id: string): Promise<TicketRecord | null>
  findByToken(token: string): Promise<TicketRecord | null>
  /** Tickets of one queue for one service day, oldest first. */
  listByQueueDay(queueId: string, serviceDay: string): Promise<TicketRecord[]>
  /** Waiting tickets of a queue in queue order (joinedAt, then number). */
  listWaiting(queueId: string): Promise<TicketRecord[]>
  /** Next ticket number for a queue on a day. Prisma does this in a transaction. */
  nextNumber(queueId: string, serviceDay: string): Promise<number>
  create(record: TicketRecord): Promise<TicketRecord>
  update(id: string, patch: TicketPatch): Promise<TicketRecord>
  delete(id: string): Promise<void>
  deleteByQueue(queueId: string): Promise<void>
}

export interface CounterRepository {
  listByBusiness(businessId: string): Promise<CounterRecord[]>
  findById(id: string): Promise<CounterRecord | null>
  create(record: CounterRecord): Promise<CounterRecord>
  update(id: string, patch: CounterPatch): Promise<CounterRecord>
}

export interface FeedbackRepository {
  findByTicket(ticketId: string): Promise<FeedbackRecord | null>
  create(record: FeedbackRecord): Promise<FeedbackRecord>
}

export interface Repositories {
  businesses: BusinessRepository
  queues: QueueRepository
  tickets: TicketRepository
  counters: CounterRepository
  feedback: FeedbackRepository
}

export interface Clock {
  now(): Date
}

export interface IdGenerator {
  /** Record id. */
  id(): string
  /** Unguessable token for customer tickets. */
  token(): string
  /** Short random suffix for slugs. */
  shortCode(): string
}

export const systemClock: Clock = { now: () => new Date() }

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789"
const randomString = (length: number) => {
  const bytes = new Uint8Array(length)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")
}

export const randomIds: IdGenerator = {
  id: () => globalThis.crypto.randomUUID(),
  token: () => randomString(24),
  shortCode: () => randomString(4),
}
