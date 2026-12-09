import type { BusinessKind, Role, Settings, TicketStatus } from "@easyq/contracts"
import {
  notFound,
  type BusinessPatch,
  type BusinessRecord,
  type BusinessRepository,
  type ContactRecord,
  type ContactRepository,
  type CounterPatch,
  type CounterRecord,
  type CounterRepository,
  type FeedbackRecord,
  type FeedbackRepository,
  type PushAlertKind,
  type PushSubscriptionRecord,
  type PushSubscriptionRepository,
  type QueuePatch,
  type QueueRecord,
  type QueueRepository,
  type Repositories,
  type StaffPatch,
  type StaffRecord,
  type StaffRepository,
  type TicketPatch,
  type TicketRecord,
  type TicketRepository,
} from "@easyq/core"
import type { PrismaClient } from "./client"
import type {
  Business as BusinessRow,
  Counter as CounterRow,
  Feedback as FeedbackRow,
  PushSubscription as PushSubscriptionRow,
  Queue as QueueRow,
  Settings as SettingsRow,
  Staff as StaffRow,
  Ticket as TicketRow,
} from "../generated/client"

// ---------------------------------------------------------------------------
// Row ↔ record mapping. Records are the shapes in packages/core/src/ports.ts.
// ---------------------------------------------------------------------------

/** `YYYY-MM-DD` ↔ a Postgres `date` (Prisma reads it as UTC midnight). */
const toDate = (day: string) => new Date(`${day}T00:00:00.000Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)

const toSettings = (row: SettingsRow): Settings => ({
  holdTimeSeconds: row.holdTimeSeconds,
  almostTurnPosition: row.almostTurnPosition,
  maxQueueSize: row.maxQueueSize,
  openingHours: row.openingHours as Settings["openingHours"],
  welcomeMessage: row.welcomeMessage,
  moveBackPlaces: row.moveBackPlaces,
  targetWaitMinutes: row.targetWaitMinutes,
  pushAlerts: row.pushAlerts,
  counterSound: row.counterSound,
})


const toBusiness = (row: BusinessRow & { settings: SettingsRow | null }): BusinessRecord => {
  if (!row.settings) throw new Error(`Business ${row.id} has no settings row`)
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    kind: row.kind as BusinessKind,
    address: row.address,
    timezone: row.timezone,
    isDemo: row.isDemo,
    settings: toSettings(row.settings),
    displayKey: row.displayKey,
    createdAt: row.createdAt,
  }
}

const toQueue = (row: QueueRow): QueueRecord => ({
  id: row.id,
  businessId: row.businessId,
  slug: row.slug,
  name: row.name,
  prefix: row.prefix,
  isOpen: row.isOpen,
  maxSize: row.maxSize,
  serviceMinutes: row.serviceMinutes,
  createdAt: row.createdAt,
})

const toTicket = (row: TicketRow): TicketRecord => ({
  id: row.id,
  token: row.token,
  businessId: row.businessId,
  queueId: row.queueId,
  serviceDay: toDay(row.serviceDay),
  number: row.number,
  name: row.name,
  status: row.status as TicketStatus,
  counterId: row.counterId,
  joinedAt: row.joinedAt,
  calledAt: row.calledAt,
  checkedInAt: row.checkedInAt,
  servedAt: row.servedAt,
  endedAt: row.endedAt,
  replacedById: row.replacedById,
  movedBackAt: row.movedBackAt,
})

const toCounter = (row: CounterRow & { queues: { queueId: string }[] }): CounterRecord => ({
  id: row.id,
  businessId: row.businessId,
  name: row.name,
  queueIds: row.queues.map((q) => q.queueId),
  isActive: row.isActive,
  isPaused: row.isPaused,
  createdAt: row.createdAt,
})

const toStaff = (row: StaffRow): StaffRecord => ({
  id: row.id,
  businessId: row.businessId,
  userId: row.userId,
  name: row.name,
  email: row.email,
  role: row.role as Role,
  counterId: row.counterId,
  status: row.status as StaffRecord["status"],
  inviteToken: row.inviteToken,
  invitedAt: row.invitedAt,
  lastActiveAt: row.lastActiveAt,
})

const toFeedback = (row: FeedbackRow): FeedbackRecord => ({
  id: row.id,
  businessId: row.businessId,
  queueId: row.queueId,
  ticketId: row.ticketId,
  rating: row.rating,
  tags: row.tags,
  comment: row.comment,
  createdAt: row.createdAt,
})

const toPushSubscription = (row: PushSubscriptionRow): PushSubscriptionRecord => ({
  id: row.id,
  businessId: row.businessId,
  ticketId: row.ticketId,
  endpoint: row.endpoint,
  p256dh: row.p256dh,
  auth: row.auth,
  createdAt: row.createdAt,
  almostSentAt: row.almostSentAt,
  turnSentAt: row.turnSentAt,
})

/** Prisma's "record to update not found" becomes the same NOT_FOUND the in-memory repositories throw. */
async function orNotFound<T>(what: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") throw notFound(what)
    throw error
  }
}

const queueOrder = [{ joinedAt: "asc" as const }, { number: "asc" as const }]
const withSettings = { settings: true } as const
const withQueueIds = { queues: { select: { queueId: true }, orderBy: { position: "asc" as const } } } as const

// ---------------------------------------------------------------------------
// Repositories
// ---------------------------------------------------------------------------

export class PrismaBusinessRepository implements BusinessRepository {
  constructor(private readonly db: PrismaClient) {}

  async findById(id: string) {
    const row = await this.db.business.findUnique({ where: { id }, include: withSettings })
    return row ? toBusiness(row) : null
  }

  async findBySlug(slug: string) {
    const row = await this.db.business.findUnique({ where: { slug }, include: withSettings })
    return row ? toBusiness(row) : null
  }

  async listDemo() {
    const rows = await this.db.business.findMany({ where: { isDemo: true }, include: withSettings, orderBy: { createdAt: "asc" } })
    return rows.map(toBusiness)
  }

  async create(record: BusinessRecord) {
    const { settings, ...business } = record
    const row = await this.db.business.create({
      data: { ...business, settings: { create: settings } },
      include: withSettings,
    })
    return toBusiness(row)
  }

  async update(id: string, patch: BusinessPatch) {
    const { settings, ...fields } = patch
    const row = await orNotFound("Business", () =>
      this.db.business.update({
        where: { id },
        data: { ...fields, ...(settings ? { settings: { update: settings } } : {}) },
        include: withSettings,
      }),
    )
    return toBusiness(row)
  }
}

export class PrismaQueueRepository implements QueueRepository {
  constructor(private readonly db: PrismaClient) {}

  async listByBusiness(businessId: string) {
    const rows = await this.db.queue.findMany({ where: { businessId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })
    return rows.map(toQueue)
  }

  async findById(id: string) {
    const row = await this.db.queue.findUnique({ where: { id } })
    return row ? toQueue(row) : null
  }

  async findBySlug(slug: string) {
    const row = await this.db.queue.findUnique({ where: { slug } })
    return row ? toQueue(row) : null
  }

  async create(record: QueueRecord) {
    return toQueue(await this.db.queue.create({ data: record }))
  }

  async update(id: string, patch: QueuePatch) {
    return toQueue(await orNotFound("Queue", () => this.db.queue.update({ where: { id }, data: patch })))
  }

  async delete(id: string) {
    await this.db.queue.deleteMany({ where: { id } })
  }
}

export class PrismaTicketRepository implements TicketRepository {
  constructor(private readonly db: PrismaClient) {}

  async findById(id: string) {
    const row = await this.db.ticket.findUnique({ where: { id } })
    return row ? toTicket(row) : null
  }

  async findByToken(token: string) {
    const row = await this.db.ticket.findUnique({ where: { token } })
    return row ? toTicket(row) : null
  }

  async listByQueueDay(queueId: string, serviceDay: string) {
    const rows = await this.db.ticket.findMany({ where: { queueId, serviceDay: toDate(serviceDay) }, orderBy: queueOrder })
    return rows.map(toTicket)
  }

  async listByBusinessDays(businessId: string, fromDay: string, toDay: string) {
    const rows = await this.db.ticket.findMany({
      where: { businessId, serviceDay: { gte: toDate(fromDay), lte: toDate(toDay) } },
      orderBy: queueOrder,
    })
    return rows.map(toTicket)
  }

  async listWaiting(queueId: string) {
    const rows = await this.db.ticket.findMany({ where: { queueId, status: "waiting" }, orderBy: queueOrder })
    return rows.map(toTicket)
  }

  /**
   * One atomic statement: the per-queue-per-day row is created or bumped under a row lock,
   * so two joins at the same moment never get the same number. It never goes below the
   * highest number already in the table, so tickets written directly (seeds) are respected.
   */
  async nextNumber(queueId: string, serviceDay: string) {
    const [row] = await this.db.$queryRaw<{ last_number: number }[]>`
      INSERT INTO queue_day_counters (queue_id, service_day, last_number)
      VALUES (
        ${queueId}, ${serviceDay}::date,
        COALESCE((SELECT max(number) FROM tickets WHERE queue_id = ${queueId} AND service_day = ${serviceDay}::date), 0) + 1
      )
      ON CONFLICT (queue_id, service_day)
      DO UPDATE SET last_number = GREATEST(queue_day_counters.last_number + 1, EXCLUDED.last_number)
      RETURNING last_number`
    return row!.last_number
  }

  /**
   * Locks the head of the waiting line with FOR UPDATE SKIP LOCKED and calls it in the same
   * transaction: two counters pressing "Call next" together get two different customers.
   */
  async claimNext(queueId: string, patch: TicketPatch) {
    return this.db.$transaction(async (tx) => {
      const [head] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM tickets
        WHERE queue_id = ${queueId} AND status = 'waiting'
        ORDER BY joined_at, number
        LIMIT 1
        FOR UPDATE SKIP LOCKED`
      if (!head) return null
      return toTicket(await tx.ticket.update({ where: { id: head.id }, data: patch }))
    })
  }

  async listActiveByBusiness(businessId: string) {
    const rows = await this.db.ticket.findMany({
      where: { businessId, status: { in: ["called", "serving"] } },
      orderBy: [{ calledAt: "asc" }, { id: "asc" }],
    })
    return rows.map(toTicket)
  }

  async listAwaitingCheckIn() {
    const rows = await this.db.ticket.findMany({ where: { status: "called", checkedInAt: null }, orderBy: { calledAt: "asc" } })
    return rows.map(toTicket)
  }

  /** One conditional UPDATE: a check-in or "call again" committed first makes it match nothing. */
  async expireHold(id: string, calledAt: Date, patch: TicketPatch) {
    const { count } = await this.db.ticket.updateMany({
      where: { id, status: "called", checkedInAt: null, calledAt },
      data: patch,
    })
    return count === 1 ? this.findById(id) : null
  }

  async create(record: TicketRecord) {
    return toTicket(await this.db.ticket.create({ data: { ...record, serviceDay: toDate(record.serviceDay) } }))
  }

  async update(id: string, patch: TicketPatch) {
    return toTicket(await orNotFound("Ticket", () => this.db.ticket.update({ where: { id }, data: patch })))
  }

  async delete(id: string) {
    await this.db.ticket.deleteMany({ where: { id } })
  }

  async deleteByQueue(queueId: string) {
    await this.db.ticket.deleteMany({ where: { queueId } })
  }
}

export class PrismaCounterRepository implements CounterRepository {
  constructor(private readonly db: PrismaClient) {}

  async listByBusiness(businessId: string) {
    const rows = await this.db.counter.findMany({ where: { businessId }, include: withQueueIds })
    // Same order as the in-memory repository: creation time, then name with numbers in order.
    return rows
      .map(toCounter)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.name.localeCompare(b.name, undefined, { numeric: true }))
  }

  async findById(id: string) {
    const row = await this.db.counter.findUnique({ where: { id }, include: withQueueIds })
    return row ? toCounter(row) : null
  }

  async create(record: CounterRecord) {
    const { queueIds, ...counter } = record
    const row = await this.db.counter.create({
      data: { ...counter, queues: { create: queueIds.map((queueId, position) => ({ queueId, position })) } },
      include: withQueueIds,
    })
    return toCounter(row)
  }

  async update(id: string, patch: CounterPatch) {
    const { queueIds, ...fields } = patch
    const row = await orNotFound("Counter", () =>
      this.db.counter.update({
        where: { id },
        data: {
          ...fields,
          ...(queueIds
            ? { queues: { deleteMany: {}, create: queueIds.map((queueId, position) => ({ queueId, position })) } }
            : {}),
        },
        include: withQueueIds,
      }),
    )
    return toCounter(row)
  }

  async delete(id: string) {
    await this.db.counter.deleteMany({ where: { id } })
  }
}

export class PrismaStaffRepository implements StaffRepository {
  constructor(private readonly db: PrismaClient) {}

  async listByBusiness(businessId: string) {
    const rows = await this.db.staff.findMany({ where: { businessId }, orderBy: [{ invitedAt: "asc" }, { id: "asc" }] })
    return rows.map(toStaff)
  }

  async findById(id: string) {
    const row = await this.db.staff.findUnique({ where: { id } })
    return row ? toStaff(row) : null
  }

  async findByEmail(businessId: string, email: string) {
    const row = await this.db.staff.findFirst({ where: { businessId, email: { equals: email, mode: "insensitive" } } })
    return row ? toStaff(row) : null
  }

  async findByUserId(userId: string) {
    const row = await this.db.staff.findUnique({ where: { userId } })
    return row ? toStaff(row) : null
  }

  async findByInviteToken(token: string) {
    const row = await this.db.staff.findUnique({ where: { inviteToken: token } })
    return row ? toStaff(row) : null
  }

  async create(record: StaffRecord) {
    return toStaff(await this.db.staff.create({ data: record }))
  }

  async update(id: string, patch: StaffPatch) {
    return toStaff(await orNotFound("Staff member", () => this.db.staff.update({ where: { id }, data: patch })))
  }

  async delete(id: string) {
    await this.db.staff.deleteMany({ where: { id } })
  }
}

export class PrismaContactRepository implements ContactRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(record: ContactRecord) {
    await this.db.contact.create({ data: { ...record, message: record.message ?? null } })
    return record
  }
}

export class PrismaFeedbackRepository implements FeedbackRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByTicket(ticketId: string) {
    const row = await this.db.feedback.findUnique({ where: { ticketId } })
    return row ? toFeedback(row) : null
  }

  async listByBusinessSince(businessId: string, since: Date) {
    const rows = await this.db.feedback.findMany({
      where: { businessId, createdAt: { gte: since } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
    return rows.map(toFeedback)
  }

  async create(record: FeedbackRecord) {
    return toFeedback(await this.db.feedback.create({ data: record }))
  }
}

export class PrismaPushSubscriptionRepository implements PushSubscriptionRepository {
  constructor(private readonly db: PrismaClient) {}

  async upsert(record: PushSubscriptionRecord) {
    const { id, endpoint, ...rest } = record
    return toPushSubscription(
      await this.db.pushSubscription.upsert({ where: { endpoint }, create: record, update: { ...rest } }),
    )
  }

  async listByTickets(ticketIds: string[]) {
    if (ticketIds.length === 0) return []
    const rows = await this.db.pushSubscription.findMany({ where: { ticketId: { in: ticketIds } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })
    return rows.map(toPushSubscription)
  }

  /** `UPDATE … WHERE <kind>_sent_at IS NULL`: only one caller ever gets true. */
  async claim(id: string, kind: PushAlertKind, at: Date) {
    const { count } =
      kind === "almost"
        ? await this.db.pushSubscription.updateMany({ where: { id, almostSentAt: null }, data: { almostSentAt: at } })
        : await this.db.pushSubscription.updateMany({ where: { id, turnSentAt: null }, data: { turnSentAt: at } })
    return count === 1
  }

  async delete(id: string) {
    await this.db.pushSubscription.deleteMany({ where: { id } })
  }
}

/** Prisma-backed repositories: the same interfaces as `createInMemoryRepositories()`. */
export function createPrismaRepositories(db: PrismaClient): Repositories {
  return {
    system: {
      ping: async () => {
        await db.$queryRaw`SELECT 1`
      },
    },
    businesses: new PrismaBusinessRepository(db),
    queues: new PrismaQueueRepository(db),
    tickets: new PrismaTicketRepository(db),
    counters: new PrismaCounterRepository(db),
    staff: new PrismaStaffRepository(db),
    feedback: new PrismaFeedbackRepository(db),
    contacts: new PrismaContactRepository(db),
    push: new PrismaPushSubscriptionRepository(db),
  }
}
