import type { CallNextBody, FeedbackBody, JoinQueueBody, PublicTicket, Ticket, TransferBody } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertSameBusiness } from "../actor"
import { AppError, conflict, notFound } from "../errors"
import { toPublicTicket, toTicket } from "../mappers"
import type { BusinessRecord, CounterRecord, QueueRecord, TicketRecord, TicketPatch } from "../ports"
import { serviceDay } from "../time"
import { canRejoin } from "../rules/customer"
import { canMoveBack, moveBackJoinedAt } from "../rules/staff"
import type { ServiceDeps } from "./deps"
import type { NotificationService } from "./notification-service"
import { loadSnapshot } from "./snapshot"

const isActive = (t: TicketRecord) => t.status === "waiting" || t.status === "called" || t.status === "serving"

export class TicketService {
  constructor(
    private readonly deps: ServiceDeps,
    /** Turn alerts after anything that moves a queue. Optional so tests can leave it out. */
    private readonly notifications?: NotificationService,
  ) {}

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
    return this.alongside(this.publicView(updated), ticket.queueId)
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

  /** "Move back": a waiting customer lets a few people go first, once. */
  async moveBack(token: string): Promise<PublicTicket> {
    const ticket = await this.byToken(token)
    const queue = await this.queue(ticket.queueId)
    const business = await this.business(queue.businessId)
    const waiting = await this.deps.repos.tickets.listWaiting(queue.id)
    const index = waiting.findIndex((t) => t.id === ticket.id)
    const position = index >= 0 ? index + 1 : null
    if (!canMoveBack(ticket, position, waiting.length)) {
      throw conflict(ticket.movedBackAt ? "You have already moved back once" : "There is no one behind you to let go first")
    }
    const joinedAt = moveBackJoinedAt(waiting, ticket.id, business.settings.moveBackPlaces)!
    const updated = await this.deps.repos.tickets.update(ticket.id, { joinedAt, movedBackAt: this.deps.clock.now() })
    this.deps.logger.info("ticket.moved_back", { ticketId: ticket.id, places: business.settings.moveBackPlaces })
    return this.alongside(this.publicView(updated), queue.id)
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

  /**
   * Calls the head of the waiting line, to a counter when one is given.
   * Returns null when nobody is waiting.
   */
  async callNext(actor: Actor, queueId: string, input: z.output<typeof CallNextBody>): Promise<Ticket | null> {
    const queue = await this.queue(queueId)
    assertSameBusiness(actor, queue.businessId)
    if (input.counterId) {
      const counter = await this.counter(actor, input.counterId)
      this.assertCanCall(counter)
      if (!counter.queueIds.includes(queue.id)) throw conflict(`${counter.name} does not serve ${queue.name}`)
    }
    const updated = await this.claim(queue.id, input.counterId ?? null)
    await this.changed(queue.id)
    return updated ? toTicket(updated, queue) : null
  }

  /**
   * The minute job's call: when a hold runs out, the same counter gets the next person,
   * if it is still in use, not paused, still serves the queue and has nobody else called.
   * No actor, because no person is acting. Alerts are left to the caller.
   */
  async callNextFor(queueId: string, counterId: string): Promise<TicketRecord | null> {
    const counter = await this.deps.repos.counters.findById(counterId)
    if (!counter || !counter.isActive || counter.isPaused || !counter.queueIds.includes(queueId)) return null
    const queue = await this.queue(queueId)
    const business = await this.business(queue.businessId)
    const today = await this.deps.repos.tickets.listByQueueDay(queue.id, serviceDay(this.deps.clock.now(), business.timezone))
    if (today.some((t) => t.counterId === counterId && (t.status === "called" || t.status === "serving"))) return null
    return this.claim(queue.id, counterId)
  }

  private async claim(queueId: string, counterId: string | null): Promise<TicketRecord | null> {
    const patch: TicketPatch = { status: "called", calledAt: this.deps.clock.now(), checkedInAt: null, counterId }
    const updated = await this.deps.repos.tickets.claimNext(queueId, patch)
    if (updated) this.deps.logger.info("ticket.called", { ticketId: updated.id, queueId, counterId })
    return updated
  }

  /** Calls the same customer again; the hold time starts over. */
  async callAgain(actor: Actor, id: string): Promise<Ticket> {
    const ticket = await this.byId(id)
    assertSameBusiness(actor, ticket.businessId)
    if (ticket.status !== "called") throw conflict("Only a called ticket can be called again")
    const updated = await this.deps.repos.tickets.update(id, { calledAt: this.deps.clock.now() })
    this.deps.logger.info("ticket.called_again", { ticketId: id })
    return toTicket(updated, await this.queue(updated.queueId))
  }

  /** The called customer did not come. They see the missed screen and may rejoin. */
  async markNoShow(actor: Actor, id: string): Promise<Ticket> {
    const ticket = await this.byId(id)
    assertSameBusiness(actor, ticket.businessId)
    if (ticket.status !== "called" && ticket.status !== "serving") throw conflict("Only a called ticket can be marked as a no-show")
    const updated = await this.deps.repos.tickets.update(id, { status: "no_show", endedAt: this.deps.clock.now() })
    this.deps.logger.info("ticket.no_show", { ticketId: id })
    return this.alongside(this.staffView(updated), ticket.queueId)
  }

  /**
   * Sends a ticket elsewhere. To a counter: the called customer goes to that counter instead.
   * To another queue: the ticket waits there with a new number but keeps its place,
   * because position follows the original join time. The token, and so the customer's link, stays the same.
   */
  async transfer(actor: Actor, id: string, input: z.output<typeof TransferBody>): Promise<Ticket> {
    const ticket = await this.byId(id)
    assertSameBusiness(actor, ticket.businessId)
    if (!isActive(ticket)) throw conflict("This ticket is no longer in the queue")

    if (input.counterId) {
      if (ticket.status === "waiting") throw conflict("Call this ticket before sending it to a counter")
      const counter = await this.counter(actor, input.counterId)
      this.assertCanCall(counter)
      if (!counter.queueIds.includes(ticket.queueId)) throw conflict(`${counter.name} does not serve this queue`)
      const updated = await this.deps.repos.tickets.update(id, { counterId: counter.id })
      this.deps.logger.info("ticket.transferred", { ticketId: id, counterId: counter.id })
      return this.alongside(this.staffView(updated), ticket.queueId)
    }

    const target = await this.queue(input.queueId!)
    assertSameBusiness(actor, target.businessId)
    if (target.id === ticket.queueId) throw conflict("The ticket is already in this queue")
    const updated = await this.deps.repos.tickets.update(id, {
      queueId: target.id,
      number: await this.deps.repos.tickets.nextNumber(target.id, ticket.serviceDay),
      status: "waiting",
      counterId: null,
      calledAt: null,
      checkedInAt: null,
    })
    this.deps.logger.info("ticket.transferred", { ticketId: id, queueId: target.id })
    await this.changed(ticket.queueId, target.id)
    return toTicket(updated, target)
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
    return this.alongside(this.staffView(updated), ticket.queueId)
  }

  /** Staff remove a ticket entirely. */
  async remove(actor: Actor, id: string): Promise<void> {
    const ticket = await this.byId(id)
    assertSameBusiness(actor, ticket.businessId)
    await this.deps.repos.tickets.delete(id)
    this.deps.logger.info("ticket.removed", { ticketId: id })
    await this.changed(ticket.queueId)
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
      movedBackAt: null,
    })
  }

  /** Runs the alerts for a change while the response is being built, so they add little to the wait. */
  private async alongside<T>(work: Promise<T>, ...queueIds: string[]): Promise<T> {
    const [result] = await Promise.all([work, this.changed(...queueIds)])
    return result
  }

  private async staffView(ticket: TicketRecord): Promise<Ticket> {
    return toTicket(ticket, await this.queue(ticket.queueId))
  }

  /** Sends any turn alerts the change made due. Never throws. */
  private async changed(...queueIds: string[]): Promise<void> {
    const notifications = this.notifications
    if (!notifications) return
    await Promise.all(queueIds.map((queueId) => notifications.queueChanged(queueId)))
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
      pushKey: this.notifications?.publicKey(business) ?? null,
    })
  }

  private async counter(actor: Actor, id: string): Promise<CounterRecord> {
    const counter = await this.deps.repos.counters.findById(id)
    if (!counter) throw notFound("Counter")
    assertSameBusiness(actor, counter.businessId)
    return counter
  }

  private assertCanCall(counter: CounterRecord): void {
    if (!counter.isActive) throw conflict(`${counter.name} is not in use`)
    if (counter.isPaused) throw conflict(`${counter.name} is paused`)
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
