import type { BusinessKind, ContactBody, Role, Settings, TicketStatus } from "@easyq/contracts"
import type { z } from "zod"

export interface BusinessRecord {
  id: string
  name: string
  slug: string
  kind: BusinessKind
  address: string
  timezone: string
  isDemo: boolean
  settings: Settings
  /** Secret in the TV display link. */
  displayKey: string
  createdAt: Date
}
export type BusinessPatch = Partial<Pick<BusinessRecord, "name" | "slug" | "kind" | "address" | "timezone" | "settings">>

export interface QueueRecord {
  id: string
  businessId: string
  slug: string
  name: string
  prefix: string
  isOpen: boolean
  maxSize: number | null
  /** Expected minutes per customer until today's real average exists. */
  serviceMinutes: number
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
export type QueuePatch = Partial<Pick<QueueRecord, "name" | "isOpen" | "maxSize" | "serviceMinutes">>

export interface StaffRecord {
  id: string
  businessId: string
  /** The signed-in account (Supabase user id) once the person has joined. One business per account. */
  userId: string | null
  name: string
  email: string
  role: Role
  counterId: string | null
  status: "invited" | "active"
  /** Secret in the invite link while the invite is open; cleared when accepted. */
  inviteToken: string | null
  invitedAt: Date
  lastActiveAt: Date | null
}
export type StaffPatch = Partial<
  Pick<StaffRecord, "name" | "role" | "counterId" | "status" | "lastActiveAt" | "userId" | "inviteToken">
>

/** A "Book a demo" request from the contact page. */
export type ContactRecord = z.output<typeof ContactBody> & { id: string; createdAt: Date }

export interface BusinessRepository {
  findById(id: string): Promise<BusinessRecord | null>
  findBySlug(slug: string): Promise<BusinessRecord | null>
  create(record: BusinessRecord): Promise<BusinessRecord>
  update(id: string, patch: BusinessPatch): Promise<BusinessRecord>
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
  /** A business's tickets whose service day is between `fromDay` and `toDay` (inclusive, YYYY-MM-DD). */
  listByBusinessDays(businessId: string, fromDay: string, toDay: string): Promise<TicketRecord[]>
  /** Waiting tickets of a queue in queue order (joinedAt, then number). */
  listWaiting(queueId: string): Promise<TicketRecord[]>
  /** Next ticket number for a queue on a day. Prisma does this in one atomic statement. */
  nextNumber(queueId: string, serviceDay: string): Promise<number>
  /**
   * Atomically applies `patch` to the head of the waiting line (listWaiting order) and returns it,
   * or null when nobody waits. Prisma locks the row with FOR UPDATE SKIP LOCKED, so two
   * counters calling at once never get the same customer.
   */
  claimNext(queueId: string, patch: TicketPatch): Promise<TicketRecord | null>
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
  delete(id: string): Promise<void>
}

export interface StaffRepository {
  listByBusiness(businessId: string): Promise<StaffRecord[]>
  findById(id: string): Promise<StaffRecord | null>
  findByEmail(businessId: string, email: string): Promise<StaffRecord | null>
  findByUserId(userId: string): Promise<StaffRecord | null>
  findByInviteToken(token: string): Promise<StaffRecord | null>
  create(record: StaffRecord): Promise<StaffRecord>
  update(id: string, patch: StaffPatch): Promise<StaffRecord>
  delete(id: string): Promise<void>
}

export interface ContactRepository {
  create(record: ContactRecord): Promise<ContactRecord>
}

export interface FeedbackRepository {
  findByTicket(ticketId: string): Promise<FeedbackRecord | null>
  /** A business's feedback created at or after `since`. */
  listByBusinessSince(businessId: string, since: Date): Promise<FeedbackRecord[]>
  create(record: FeedbackRecord): Promise<FeedbackRecord>
}

export interface Repositories {
  businesses: BusinessRepository
  queues: QueueRepository
  tickets: TicketRepository
  counters: CounterRepository
  staff: StaffRepository
  feedback: FeedbackRepository
  contacts: ContactRepository
}

/** A person proven by a verified access token. Who they are, not what they may do. */
export interface Identity {
  /** The auth provider's user id (Supabase `sub`). */
  userId: string
  email: string
  name: string
}

/**
 * Turns a bearer token into an Identity, or null when it is missing, expired or forged.
 * packages/auth implements it for Supabase; tests use a fake.
 */
export interface AuthVerifier {
  verify(token: string): Promise<Identity | null>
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
