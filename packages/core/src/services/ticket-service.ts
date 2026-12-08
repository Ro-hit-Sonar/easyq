import type { JoinQueueBody, PublicTicket, Ticket } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertSameBusiness } from "../actor"
import { AppError, conflict, notFound } from "../errors"
import { toPublicTicket, toTicket } from "../mappers"
import type { BusinessRecord, QueueRecord, TicketRecord } from "../ports"
import { serviceDay } from "../time"
import type { ServiceDeps } from "./deps"

const isActive = (t: TicketRecord) => t.status === "waiting" || t.status === "called" || t.status === "serving"

export class TicketService {
  constructor(private readonly deps: ServiceDeps) {}

  /** A customer takes a ticket. */
  async join(queueId: string, input: z.output<typeof JoinQueueBody>): Promise<PublicTicket> {
    const { tickets } = this.deps.repos
    const queue = await this.queue(queueId)
    const business = await this.business(queue.businessId)
    if (!queue.isOpen) throw new AppError("QUEUE_CLOSED", "This queue is closed right now")

    const waiting = await tickets.listWaiting(queue.id)
    const limit = queue.maxSize ?? business.settings.maxQueueSize
    if (limit !== null && waiting.length >= limit) throw new AppError("QUEUE_FULL", "This queue is full right now")

    const name = input.name.trim()
    if (waiting.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
      throw conflict(`Someone named ${name} is already waiting in this queue`)
    }

    const now = this.deps.clock.now()
    const day = serviceDay(now, business.timezone)
    const record: TicketRecord = {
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
      servedAt: null,
      endedAt: null,
    }
    await tickets.create(record)
    this.deps.logger.info("ticket.joined", { ticketId: record.id, queueId: queue.id })
    return toPublicTicket(record, queue, [...waiting, record])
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

  private async publicView(ticket: TicketRecord): Promise<PublicTicket> {
    const queue = await this.queue(ticket.queueId)
    const waiting = await this.deps.repos.tickets.listWaiting(queue.id)
    return toPublicTicket(ticket, queue, waiting)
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
