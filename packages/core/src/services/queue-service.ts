import type { CreateQueueBody, PublicQueue, Queue, QueueWithTickets } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertOwner, assertSameBusiness } from "../actor"
import { AppError, notFound } from "../errors"
import { toPublicQueue, toQueue, toTicket } from "../mappers"
import type { BusinessRecord, QueueRecord, TicketRecord } from "../ports"
import { serviceDay } from "../time"
import type { ServiceDeps } from "./deps"

const PREFIXES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "queue"
  )
}

export class QueueService {
  constructor(private readonly deps: ServiceDeps) {}

  /** The actor's queues, each with its waiting tickets (queue order) and today's finished ones. */
  async list(actor: Actor): Promise<QueueWithTickets[]> {
    const { queues, tickets } = this.deps.repos
    const business = await this.business(actor.businessId)
    const day = serviceDay(this.deps.clock.now(), business.timezone)
    const records = await queues.listByBusiness(actor.businessId)

    return Promise.all(
      records.map(async (queue) => {
        const [waiting, today] = await Promise.all([
          tickets.listWaiting(queue.id),
          tickets.listByQueueDay(queue.id, day),
        ])
        const rest = today.filter((t) => t.status !== "waiting")
        return { ...toQueue(queue), tickets: [...waiting, ...rest].map((t) => toTicket(t, queue)) }
      }),
    )
  }

  async create(actor: Actor, input: z.output<typeof CreateQueueBody>): Promise<Queue> {
    assertOwner(actor)
    const { queues } = this.deps.repos
    const existing = await queues.listByBusiness(actor.businessId)
    const used = new Set(existing.map((q) => q.prefix))
    const prefix = PREFIXES.find((p) => !used.has(p)) ?? "Q"

    const record: QueueRecord = {
      id: this.deps.ids.id(),
      businessId: actor.businessId,
      slug: await this.uniqueSlug(input.name),
      name: input.name,
      prefix,
      isOpen: true,
      maxSize: input.maxSize ?? null,
      createdAt: this.deps.clock.now(),
    }
    await queues.create(record)
    this.deps.logger.info("queue.created", { queueId: record.id, businessId: record.businessId })
    return toQueue(record)
  }

  async remove(actor: Actor, id: string): Promise<void> {
    assertOwner(actor)
    const queue = await this.queue(id)
    assertSameBusiness(actor, queue.businessId)
    await this.deps.repos.tickets.deleteByQueue(id)
    await this.deps.repos.queues.delete(id)
    this.deps.logger.info("queue.deleted", { queueId: id })
  }

  /** What the join page shows. Contains no customer names. */
  async getPublic(slug: string): Promise<PublicQueue> {
    const { queues, tickets } = this.deps.repos
    const queue = await queues.findBySlug(slug)
    if (!queue) throw notFound("Queue")
    const business = await this.business(queue.businessId)
    const day = serviceDay(this.deps.clock.now(), business.timezone)
    const [waiting, today] = await Promise.all([tickets.listWaiting(queue.id), tickets.listByQueueDay(queue.id, day)])
    return toPublicQueue(queue, business, waiting, latestCalled(today))
  }

  private async queue(id: string): Promise<QueueRecord> {
    const queue = await this.deps.repos.queues.findById(id)
    if (!queue) throw notFound("Queue")
    return queue
  }

  private async business(id: string): Promise<BusinessRecord> {
    const business = await this.deps.repos.businesses.findById(id)
    if (!business) throw notFound("Business")
    return business
  }

  private async uniqueSlug(name: string): Promise<string> {
    const base = slugify(name)
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = `${base}-${this.deps.ids.shortCode()}`
      if (!(await this.deps.repos.queues.findBySlug(slug))) return slug
    }
    throw new AppError("INTERNAL", "Could not create a unique link for this queue")
  }
}

/** The ticket most recently called to a counter and not yet finished. */
export function latestCalled(tickets: TicketRecord[]): TicketRecord | null {
  let latest: TicketRecord | null = null
  for (const t of tickets) {
    if ((t.status === "called" || t.status === "serving") && t.calledAt) {
      if (!latest || t.calledAt > latest.calledAt!) latest = t
    }
  }
  return latest
}
