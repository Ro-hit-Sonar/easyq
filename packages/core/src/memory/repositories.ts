import type {
  BusinessPatch,
  BusinessRecord,
  ContactRecord,
  ContactRepository,
  BusinessRepository,
  CounterPatch,
  CounterRecord,
  CounterRepository,
  FeedbackRecord,
  FeedbackRepository,
  PushAlertKind,
  PushSubscriptionRecord,
  PushSubscriptionRepository,
  QueuePatch,
  QueueRecord,
  QueueRepository,
  Repositories,
  StaffPatch,
  StaffRecord,
  StaffRepository,
  TicketPatch,
  TicketRecord,
  TicketRepository,
} from "../ports"
import { notFound } from "../errors"
import { nextToCall } from "../rules/staff"

const clone = <T>(value: T): T => structuredClone(value)

const byQueueOrder = (a: TicketRecord, b: TicketRecord) =>
  a.joinedAt.getTime() - b.joinedAt.getTime() || a.number - b.number

export class InMemoryBusinessRepository implements BusinessRepository {
  private readonly rows = new Map<string, BusinessRecord>()

  async findById(id: string) {
    const row = this.rows.get(id)
    return row ? clone(row) : null
  }

  async findBySlug(slug: string) {
    const row = [...this.rows.values()].find((b) => b.slug === slug)
    return row ? clone(row) : null
  }

  async listDemo() {
    return [...this.rows.values()].filter((b) => b.isDemo).map(clone)
  }

  async create(record: BusinessRecord) {
    this.rows.set(record.id, clone(record))
    return clone(record)
  }

  async update(id: string, patch: BusinessPatch) {
    const row = this.rows.get(id)
    if (!row) throw notFound("Business")
    const next = { ...row, ...patch }
    this.rows.set(id, next)
    return clone(next)
  }
}

export class InMemoryQueueRepository implements QueueRepository {
  private readonly rows = new Map<string, QueueRecord>()

  async listByBusiness(businessId: string) {
    return [...this.rows.values()]
      .filter((q) => q.businessId === businessId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(clone)
  }

  async findById(id: string) {
    const row = this.rows.get(id)
    return row ? clone(row) : null
  }

  async findBySlug(slug: string) {
    const row = [...this.rows.values()].find((q) => q.slug === slug)
    return row ? clone(row) : null
  }

  async create(record: QueueRecord) {
    this.rows.set(record.id, clone(record))
    return clone(record)
  }

  async update(id: string, patch: QueuePatch) {
    const row = this.rows.get(id)
    if (!row) throw notFound("Queue")
    const next = { ...row, ...patch }
    this.rows.set(id, next)
    return clone(next)
  }

  async delete(id: string) {
    this.rows.delete(id)
  }
}

export class InMemoryTicketRepository implements TicketRepository {
  private readonly rows = new Map<string, TicketRecord>()

  async findById(id: string) {
    const row = this.rows.get(id)
    return row ? clone(row) : null
  }

  async findByToken(token: string) {
    const row = [...this.rows.values()].find((t) => t.token === token)
    return row ? clone(row) : null
  }

  async listByQueueDay(queueId: string, serviceDay: string) {
    return [...this.rows.values()]
      .filter((t) => t.queueId === queueId && t.serviceDay === serviceDay)
      .sort(byQueueOrder)
      .map(clone)
  }

  async listByBusinessDays(businessId: string, fromDay: string, toDay: string) {
    return [...this.rows.values()]
      .filter((t) => t.businessId === businessId && t.serviceDay >= fromDay && t.serviceDay <= toDay)
      .sort(byQueueOrder)
      .map(clone)
  }

  async listWaiting(queueId: string) {
    return [...this.rows.values()]
      .filter((t) => t.queueId === queueId && t.status === "waiting")
      .sort(byQueueOrder)
      .map(clone)
  }

  /** Last number handed out per `queueId|serviceDay`, like the queue_day_counters table. */
  private readonly lastNumbers = new Map<string, number>()

  /** Reserves the next number: never reused, never below a ticket already in the store. */
  async nextNumber(queueId: string, serviceDay: string) {
    const key = `${queueId}|${serviceDay}`
    let max = this.lastNumbers.get(key) ?? 0
    for (const t of this.rows.values()) {
      if (t.queueId === queueId && t.serviceDay === serviceDay && t.number > max) max = t.number
    }
    this.lastNumbers.set(key, max + 1)
    return max + 1
  }

  async claimNext(queueId: string, patch: TicketPatch) {
    const head = nextToCall(await this.listWaiting(queueId))
    return head ? this.update(head.id, patch) : null
  }

  async listActiveByBusiness(businessId: string) {
    return [...this.rows.values()]
      .filter((t) => t.businessId === businessId && (t.status === "called" || t.status === "serving"))
      .sort((a, b) => (a.calledAt?.getTime() ?? 0) - (b.calledAt?.getTime() ?? 0))
      .map(clone)
  }

  async listAwaitingCheckIn() {
    return [...this.rows.values()].filter((t) => t.status === "called" && t.checkedInAt === null).map(clone)
  }

  async expireHold(id: string, calledAt: Date, patch: TicketPatch) {
    const row = this.rows.get(id)
    if (!row || row.status !== "called" || row.checkedInAt !== null || row.calledAt?.getTime() !== calledAt.getTime()) return null
    return this.update(id, patch)
  }

  async create(record: TicketRecord) {
    this.rows.set(record.id, clone(record))
    return clone(record)
  }

  async update(id: string, patch: TicketPatch) {
    const row = this.rows.get(id)
    if (!row) throw notFound("Ticket")
    const next = { ...row, ...patch }
    this.rows.set(id, next)
    return clone(next)
  }

  async delete(id: string) {
    this.rows.delete(id)
  }

  async deleteByQueue(queueId: string) {
    for (const [id, t] of this.rows) if (t.queueId === queueId) this.rows.delete(id)
  }
}

export class InMemoryCounterRepository implements CounterRepository {
  private readonly rows = new Map<string, CounterRecord>()

  async listByBusiness(businessId: string) {
    return [...this.rows.values()]
      .filter((c) => c.businessId === businessId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map(clone)
  }

  async findById(id: string) {
    const row = this.rows.get(id)
    return row ? clone(row) : null
  }

  async create(record: CounterRecord) {
    this.rows.set(record.id, clone(record))
    return clone(record)
  }

  async update(id: string, patch: CounterPatch) {
    const row = this.rows.get(id)
    if (!row) throw notFound("Counter")
    const next = { ...row, ...patch }
    this.rows.set(id, next)
    return clone(next)
  }

  async delete(id: string) {
    this.rows.delete(id)
  }
}

export class InMemoryStaffRepository implements StaffRepository {
  private readonly rows = new Map<string, StaffRecord>()

  async listByBusiness(businessId: string) {
    return [...this.rows.values()]
      .filter((s) => s.businessId === businessId)
      .sort((a, b) => a.invitedAt.getTime() - b.invitedAt.getTime())
      .map(clone)
  }

  async findById(id: string) {
    const row = this.rows.get(id)
    return row ? clone(row) : null
  }

  async findByEmail(businessId: string, email: string) {
    const lower = email.toLowerCase()
    const row = [...this.rows.values()].find((s) => s.businessId === businessId && s.email.toLowerCase() === lower)
    return row ? clone(row) : null
  }

  async findByUserId(userId: string) {
    const row = [...this.rows.values()].find((s) => s.userId === userId)
    return row ? clone(row) : null
  }

  async findByInviteToken(token: string) {
    const row = [...this.rows.values()].find((s) => s.inviteToken === token)
    return row ? clone(row) : null
  }

  async create(record: StaffRecord) {
    this.rows.set(record.id, clone(record))
    return clone(record)
  }

  async update(id: string, patch: StaffPatch) {
    const row = this.rows.get(id)
    if (!row) throw notFound("Staff member")
    const next = { ...row, ...patch }
    this.rows.set(id, next)
    return clone(next)
  }

  async delete(id: string) {
    this.rows.delete(id)
  }
}

export class InMemoryContactRepository implements ContactRepository {
  readonly rows: ContactRecord[] = []

  async create(record: ContactRecord) {
    this.rows.push(clone(record))
    return clone(record)
  }
}

export class InMemoryFeedbackRepository implements FeedbackRepository {
  private readonly rows = new Map<string, FeedbackRecord>()

  async findByTicket(ticketId: string) {
    const row = [...this.rows.values()].find((f) => f.ticketId === ticketId)
    return row ? clone(row) : null
  }

  async listByBusinessSince(businessId: string, since: Date) {
    return [...this.rows.values()].filter((f) => f.businessId === businessId && f.createdAt >= since).map(clone)
  }

  async create(record: FeedbackRecord) {
    this.rows.set(record.id, clone(record))
    return clone(record)
  }
}

export class InMemoryPushSubscriptionRepository implements PushSubscriptionRepository {
  private readonly rows = new Map<string, PushSubscriptionRecord>()

  async upsert(record: PushSubscriptionRecord) {
    for (const [id, row] of this.rows) if (row.endpoint === record.endpoint) this.rows.delete(id)
    this.rows.set(record.id, clone(record))
    return clone(record)
  }

  async listByTickets(ticketIds: string[]) {
    return [...this.rows.values()]
      .filter((r) => ticketIds.includes(r.ticketId))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(clone)
  }

  async claim(id: string, kind: PushAlertKind, at: Date) {
    const row = this.rows.get(id)
    const field = kind === "almost" ? "almostSentAt" : "turnSentAt"
    if (!row || row[field] !== null) return false
    row[field] = at
    return true
  }

  async delete(id: string) {
    this.rows.delete(id)
  }
}

/** Fresh, empty in-memory repositories. Used by tests and by the app when no DATABASE_URL is set. */
export function createInMemoryRepositories(): Repositories {
  return {
    system: { ping: async () => {} },
    businesses: new InMemoryBusinessRepository(),
    queues: new InMemoryQueueRepository(),
    tickets: new InMemoryTicketRepository(),
    counters: new InMemoryCounterRepository(),
    staff: new InMemoryStaffRepository(),
    feedback: new InMemoryFeedbackRepository(),
    contacts: new InMemoryContactRepository(),
    push: new InMemoryPushSubscriptionRepository(),
  }
}
