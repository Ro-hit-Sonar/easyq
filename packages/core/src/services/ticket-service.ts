import type { FeedbackBody, JoinQueueBody, PublicTicket, Ticket } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertSameBusiness } from "../actor"
import { AppError, conflict, notFound } from "../errors"
import { toPublicTicket, toTicket } from "../mappers"
import type { BusinessRecord, QueueRecord, TicketRecord } from "../ports"
import { serviceDay } from "../time"
import { canRejoin } from "../rules/customer"
import type { ServiceDeps } from "./deps"
import { loadSnapshot } from "./snapshot"

const isActive = (t: TicketRecord) => t.status === "waiting" || t.status === "called" || t.status === "serving"

export class TicketService {
  constructor(private readonly deps: ServiceDeps) {}

  /** A customer takes a ticket. */
  async join(queueId: string, input: z.output<typeof JoinQueueBody>): Promise<PublicTicket> {
    const queue = await this.queue(queueId)
    const business = await this.business(queue.businessId)
    const record = await this.issue(queue, business, input.name.trim())
    this.deps.logger.info("ticket.joined", { ticketId: record.id, queueId: queue.id })
    return this.publicView(record)
  }

  /** The ticket holder's live view, including their computed position. */
  async getByToken(token: string): Promise<PublicTicket> {
    const ticket = await this.byToken(token)
    return this.publicView(ticket)
  }

  /** The customer leaves the queue. */
  async leave(token: string): Promise<PublicTicket> {
    const ticket = await this.byToken(token)
    if (!isActive(ticket)) throw conflict("This ticket is no longer in the queue")
    const updated = await this.deps.repos.tickets.update(ticket.id, {
      status: "left",
      endedAt: this.deps.clock.now(),
    })
    this.deps.logger.info("ticket.left", { ticketId: ticket.id })
    return this.publicView(updated)
  }

  /** "I'm here": a called customer confirms they are at the counter. Repeating it is harmless. */
  async checkIn(token: string): Promise<PublicTicket> {
    const ticket = await this.byToken(token)
    if (ticket.status === "serving" || (ticket.status === "called" && ticket.checkedInAt)) return this.publicView(ticket)
    if (ticket.status !== "called") throw conflict("You can check in once your number is called")
    const updated = await this.deps.repos.tickets.update(ticket.id, { checkedInAt: this.deps.clock.now() })
    this.deps.logger.info("ticket.checked_in", { ticketId: ticket.id })
    return this.publicView(updated)
  }

  /**
   * After a missed turn the customer takes a new ticket at the back of the same queue,
   * under the same name. The old ticket points at the new one so its link keeps working.
   */
  async rejoin(token: string): Promise<PublicTicket> {
    const old = await this.byToken(token)
    if (old.replacedById) throw conflict("You have already rejoined with a new ticket")
    if (!canRejoin(old)) throw conflict("Only a missed turn can be rejoined")
    const queue = await this.queue(old.queueId)
    const business = await this.business(queue.businessId)
    const record = await this.issue(queue, business, old.name)
    await this.deps.repos.tickets.update(old.id, { replacedById: record.id })
    this.deps.logger.info("ticket.rejoined", { ticketId: record.id, previousId: old.id })
    return this.publicView(record)
  }

  /** One rating per served ticket. */
  async sendFeedback(token: string, input: z.output<typeof FeedbackBody>): Promise<void> {
    const ticket = await this.byToken(token)
    if (ticket.status !== "served") throw conflict("Feedback opens once you have been served")
    if (await this.deps.repos.feedback.findByTicket(ticket.id)) throw conflict("Thanks, we already have your feedback")
    await this.deps.repos.feedback.create({
      id: this.deps.ids.id(),
      businessId: ticket.businessId,
      queueId: ticket.queueId,
      ticketId: ticket.id,
      rating: input.rating,
      tags: input.tags,
      comment: input.comment ? input.comment : null,
      createdAt: this.deps.clock.now(),
    })
    this.deps.logger.info("ticket.feedback", { ticketId: ticket.id, rating: input.rating })
  }

  /** Staff mark a ticket as served. */
  async markServed(actor: Actor, id: string): Promise<Ticket> {
    const ticket = await this.byId(id)
    assertSameBusiness(actor, ticket.businessId)
    if (!isActive(ticket)) throw conflict("This ticket is no longer in the queue")
    const now = this.deps.clock.now()
    const updated = await this.deps.repos.tickets.update(id, {
      status: "served",
      calledAt: ticket.calledAt ?? now,
      servedAt: now,
      endedAt: now,
    })
    return toTicket(updated, await this.queue(updated.queueId))
  }

  /** Staff remove a ticket entirely. */
  async remove(actor: Actor, id: string): Promise<void> {
    const ticket = await this.byId(id)
    assertSameBusiness(actor, ticket.businessId)
    await this.deps.repos.tickets.delete(id)
    this.deps.logger.info("ticket.removed", { ticketId: id })
  }

  /** Checks the queue is open, not full and free of the same name, then creates a waiting ticket. */
  private async issue(queue: QueueRecord, business: BusinessRecord, name: string): Promise<TicketRecord> {
    const { tickets } = this.deps.repos
    if (!queue.isOpen) throw new AppError("QUEUE_CLOSED", "This queue is closed right now")

    const waiting = await tickets.listWaiting(queue.id)
    const limit = queue.maxSize ?? business.settings.maxQueueSize
    if (limit !== null && waiting.length >= limit) throw new AppError("QUEUE_FULL", "This queue is full right now")

    if (waiting.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
      throw conflict(`Someone named ${name} is already waiting in this queue`)
    }

    const now = this.deps.clock.now()
    const day = serviceDay(now, business.timezone)
    return tickets.create({
      id: this.deps.ids.id(),
      token: this.deps.ids.token(),
      businessId: queue.businessId,
      queueId: queue.id,
      serviceDay: day,
      number: await tickets.nextNumber(queue.id, day),
      name,
      status: "waiting",
      counterId: null,
      joinedAt: now,
      calledAt: null,
      checkedInAt: null,
      servedAt: null,
      endedAt: null,
      replacedById: null,
    })
  }

  private async publicView(ticket: TicketRecord): Promise<PublicTicket> {
    const queue = await this.queue(ticket.queueId)
    const business = await this.business(queue.businessId)
    const [snapshot, replacement, feedback] = await Promise.all([
      loadSnapshot(this.deps, queue, business),
      ticket.replacedById ? this.deps.repos.tickets.findById(ticket.replacedById) : null,
      ticket.status === "served" ? this.deps.repos.feedback.findByTicket(ticket.id) : null,
    ])
    return toPublicTicket(ticket, snapshot, {
      replacedByToken: replacement?.token ?? null,
      feedbackGiven: feedback !== null,
    })
  }

  private async byToken(token: string): Promise<TicketRecord> {
    const ticket = await this.deps.repos.tickets.findByToken(token)
    if (!ticket) throw notFound("Ticket")
    return ticket
  }

  private async byId(id: string): Promise<TicketRecord> {
    const ticket = await this.deps.repos.tickets.findById(id)
    if (!ticket) throw notFound("Ticket")
    return ticket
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
}
