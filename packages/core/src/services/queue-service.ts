import type { CreateQueueBody, PublicQueue, PublicVenue, Queue, QueueWithTickets, UpdateQueueBody } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertOwner, assertSameBusiness } from "../actor"
import { AppError, notFound } from "../errors"
import { toPublicQueue, toQueue, toTicket } from "../mappers"
import type { BusinessRecord, QueueRecord } from "../ports"
import { DEFAULT_SERVICE_MINUTES } from "../rules/customer"
import { averageWaitMinutes } from "../rules/staff"
import { serviceDay } from "../time"
import type { ServiceDeps } from "./deps"
import { assertNotDemo } from "./demo-service"
import { loadSnapshot } from "./snapshot"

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
        return {
          ...toQueue(queue),
          tickets: [...waiting, ...rest].map((t) => toTicket(t, queue)),
          averageWaitMinutes: averageWaitMinutes(today),
        }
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
      serviceMinutes: input.serviceMinutes ?? DEFAULT_SERVICE_MINUTES,
      createdAt: this.deps.clock.now(),
    }
    await queues.create(record)
    this.deps.logger.info("queue.created", { queueId: record.id, businessId: record.businessId })
    return toQueue(record)
  }

  /** Staff may open or close a queue; renaming and resizing are for the owner. */
  async update(actor: Actor, id: string, input: z.output<typeof UpdateQueueBody>): Promise<Queue> {
    const queue = await this.queue(id)
    assertSameBusiness(actor, queue.businessId)
    if (input.name !== undefined || input.maxSize !== undefined || input.serviceMinutes !== undefined) assertOwner(actor)
    const updated = await this.deps.repos.queues.update(id, input)
    this.deps.logger.info("queue.updated", { queueId: id, fields: Object.keys(input) })
    return toQueue(updated)
  }

  async remove(actor: Actor, id: string): Promise<void> {
    assertOwner(actor)
    const queue = await this.queue(id)
    assertSameBusiness(actor, queue.businessId)
    await assertNotDemo(this.deps, queue.businessId, "Deleting a service")
    await this.deps.repos.tickets.deleteByQueue(id)
    await this.deps.repos.queues.delete(id)
    this.deps.logger.info("queue.deleted", { queueId: id })
  }

  /** What the join page shows. Contains no customer names. */
  async getPublic(slug: string): Promise<PublicQueue> {
    const queue = await this.deps.repos.queues.findBySlug(slug)
    if (!queue) throw notFound("Queue")
    const business = await this.business(queue.businessId)
    return toPublicQueue(await loadSnapshot(this.deps, queue, business))
  }

  /** The venue page: a business and every service people can queue for there. */
  async getVenue(slug: string): Promise<PublicVenue> {
    const business = await this.deps.repos.businesses.findBySlug(slug)
    if (!business) throw notFound("Venue")
    const records = await this.deps.repos.queues.listByBusiness(business.id)
    const queues = await Promise.all(records.map(async (q) => toPublicQueue(await loadSnapshot(this.deps, q, business))))
    return {
      slug: business.slug,
      name: business.name,
      welcomeMessage: business.settings.welcomeMessage,
      isOpen: queues.some((q) => q.isOpen),
      waitingCount: queues.reduce((sum, q) => sum + q.waitingCount, 0),
      queues,
    }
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
