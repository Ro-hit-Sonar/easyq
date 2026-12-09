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

/** One browser that asked for turn alerts on a ticket. */
export interface PushSubscriptionRecord {
  id: string
  businessId: string
  ticketId: string
  endpoint: string
  p256dh: string
  auth: string
  createdAt: Date
  /** When "almost your turn" was sent; each alert goes out once. */
  almostSentAt: Date | null
  /** When "it's your turn" was sent. */
  turnSentAt: Date | null
}

export type PushAlertKind = "almost" | "turn"

/** A "Book a demo" request from the contact page. */
export type ContactRecord = z.output<typeof ContactBody> & { id: string; createdAt: Date }

export interface BusinessRepository {
  findById(id: string): Promise<BusinessRecord | null>
  findBySlug(slug: string): Promise<BusinessRecord | null>
  /** Businesses flagged `isDemo` (the minute job moves their queues). */
  listDemo(): Promise<BusinessRecord[]>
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
  /** A business's called and serving tickets, any day, oldest call first (who each counter has now). */
  listActiveByBusiness(businessId: string): Promise<TicketRecord[]>
  /** Called tickets nobody has checked in yet, across every business (the minute job's input). */
  listAwaitingCheckIn(): Promise<TicketRecord[]>
  /**
   * Applies `patch` only if the ticket is still called, not checked in, and was called at `calledAt`.
   * Returns the updated ticket, or null when a check-in or "call again" got there first.
   */
  expireHold(id: string, calledAt: Date, patch: TicketPatch): Promise<TicketRecord | null>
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

export interface PushSubscriptionRepository {
  /** Saves a subscription; the same browser endpoint subscribing again replaces the old row. */
  upsert(record: PushSubscriptionRecord): Promise<PushSubscriptionRecord>
  /** Subscriptions of any of these tickets, oldest first (one query for a whole queue). */
  listByTickets(ticketIds: string[]): Promise<PushSubscriptionRecord[]>
  /**
   * Marks an alert as sent, only if it wasn't already. Returns false when another request
   * claimed it first, so two requests at once never send the same alert twice.
   */
  claim(id: string, kind: PushAlertKind, at: Date): Promise<boolean>
  delete(id: string): Promise<void>
}

/** The database itself. `ping` makes one round trip, so health checks keep Supabase awake. */
export interface SystemRepository {
  ping(): Promise<void>
}

export interface Repositories {
  system: SystemRepository
  businesses: BusinessRepository
  queues: QueueRepository
  tickets: TicketRepository
  counters: CounterRepository
  staff: StaffRepository
  feedback: FeedbackRepository
  contacts: ContactRepository
  push: PushSubscriptionRepository
}

/** What a turn alert says. */
export interface PushMessage {
  title: string
  body: string
  /** Page the notification opens. */
  url: string
  /** Notifications with the same tag replace each other (one per ticket). */
  tag: string
}

/**
 * Delivers web push. packages/push implements it with the web-push library (VAPID);
 * tests use a fake. "gone" means the browser unsubscribed, so the subscription is deleted.
 */
export interface PushSender {
  /** The VAPID public key browsers subscribe with, or null when push isn't configured. */
  readonly publicKey: string | null
  send(subscription: Pick<PushSubscriptionRecord, "endpoint" | "p256dh" | "auth">, message: PushMessage): Promise<"sent" | "gone">
}

/** A sender that sends nothing: used when no VAPID keys are configured. */
export const noPush: PushSender = { publicKey: null, send: async () => "sent" }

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

/** A Supabase session minted for a demo login. */
export interface DemoSession {
  accessToken: string
  refreshToken: string
}

/**
 * Signs in as one of the shared demo logins on the server, so visitors never see the password.
 * packages/auth implements it with Supabase's password grant; null when demo logins aren't configured.
 */
export interface DemoSignIn {
  signIn(role: "owner" | "staff"): Promise<DemoSession | null>
}

/** A number in [0, 1). Injected so the demo simulation is repeatable in tests and in the seed. */
export type Random = () => number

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
