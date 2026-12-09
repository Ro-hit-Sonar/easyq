import type { PushSubscriptionBody } from "@easyq/contracts"
import type { z } from "zod"
import { conflict, notFound } from "../errors"
import { displayNumber } from "../mappers"
import type { BusinessRecord, PushAlertKind, PushMessage, PushSender, PushSubscriptionRecord, QueueRecord, TicketRecord } from "../ports"
import { holdTimeWords, ordinal } from "../rules/customer"
import { serviceDay } from "../time"
import type { ServiceDeps } from "./deps"

/**
 * Web push turn alerts: "almost your turn" and "it's your turn", each sent once per ticket
 * (per subscribed browser). Sending never fails the action that caused it.
 */
export class NotificationService {
  constructor(
    private readonly deps: ServiceDeps,
    private readonly sender: PushSender,
  ) {}

  /** The key a ticket page subscribes with, or null when this business gets no alerts. */
  publicKey(business: BusinessRecord): string | null {
    return business.settings.pushAlerts ? this.sender.publicKey : null
  }

  /** The customer allowed alerts: remember the browser, then send anything already due. */
  async subscribe(token: string, input: z.output<typeof PushSubscriptionBody>): Promise<void> {
    const ticket = await this.deps.repos.tickets.findByToken(token)
    if (!ticket) throw notFound("Ticket")
    if (ticket.status !== "waiting" && ticket.status !== "called") throw conflict("This ticket is no longer in the queue")
    const business = await this.deps.repos.businesses.findById(ticket.businessId)
    if (!business || !this.publicKey(business)) throw conflict("Turn alerts are off here")
    await this.deps.repos.push.upsert({
      id: this.deps.ids.id(),
      businessId: ticket.businessId,
      ticketId: ticket.id,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      createdAt: this.deps.clock.now(),
      almostSentAt: null,
      turnSentAt: null,
    })
    this.deps.logger.info("push.subscribed", { ticketId: ticket.id })
    await this.queueChanged(ticket.queueId)
  }

  /**
   * Something moved in a queue: alert the people now near the front, and the ones just called.
   * Returns how many alerts went out. Logs instead of throwing.
   */
  async queueChanged(queueId: string): Promise<number> {
    try {
      const queue = await this.deps.repos.queues.findById(queueId)
      if (!queue) return 0
      const business = await this.deps.repos.businesses.findById(queue.businessId)
      if (!business || !this.publicKey(business)) return 0
      const { almostTurnPosition } = business.settings

      const day = serviceDay(this.deps.clock.now(), business.timezone)
      const [waiting, today] = await Promise.all([
        this.deps.repos.tickets.listWaiting(queue.id),
        this.deps.repos.tickets.listByQueueDay(queue.id, day),
      ])
      const near = waiting.slice(0, almostTurnPosition)
      const called = today.filter((t) => t.status === "called" && !t.checkedInAt)
      // One query for every subscription that could be due; usually there are none and we stop here.
      const subscriptions = await this.deps.repos.push.listByTickets([...near, ...called].map((t) => t.id))
      if (subscriptions.length === 0) return 0
      const of = (ticket: TicketRecord) => subscriptions.filter((s) => s.ticketId === ticket.id)

      let sent = 0
      for (const [index, ticket] of near.entries()) {
        sent += await this.alert(ticket, of(ticket), "almost", () => this.almostMessage(ticket, queue, business, index + 1))
      }
      for (const ticket of called) {
        sent += await this.alert(ticket, of(ticket), "turn", () => this.turnMessage(ticket, queue, business))
      }
      return sent
    } catch (error) {
      this.deps.logger.error("push.failed", { queueId, error: String(error) })
      return 0
    }
  }

  private async alert(
    ticket: TicketRecord,
    subscriptions: PushSubscriptionRecord[],
    kind: PushAlertKind,
    compose: () => PushMessage | Promise<PushMessage>,
  ): Promise<number> {
    const due = subscriptions.filter((s) => (kind === "almost" ? s.almostSentAt : s.turnSentAt) === null)
    if (due.length === 0) return 0
    const message = await compose()
    let sent = 0
    for (const sub of due) {
      if (!(await this.deps.repos.push.claim(sub.id, kind, this.deps.clock.now()))) continue
      try {
        const result = await this.sender.send(sub, message)
        if (result === "gone") await this.deps.repos.push.delete(sub.id)
        else sent++
      } catch (error) {
        this.deps.logger.warn("push.send_failed", { ticketId: ticket.id, kind, error: String(error) })
      }
    }
    if (sent > 0) this.deps.logger.info("push.sent", { ticketId: ticket.id, kind })
    return sent
  }

  private almostMessage(ticket: TicketRecord, queue: QueueRecord, business: BusinessRecord, position: number): PushMessage {
    const number = displayNumber(queue.prefix, ticket.number)
    const where = position === 1 ? "next" : `${ordinal(position)} in line`
    return {
      title: `Almost your turn · ${number}`,
      body: `You're ${where} at ${business.name}. Please head back.`,
      url: `/ticket/${ticket.token}`,
      tag: ticket.id,
    }
  }

  private async turnMessage(ticket: TicketRecord, queue: QueueRecord, business: BusinessRecord): Promise<PushMessage> {
    const number = displayNumber(queue.prefix, ticket.number)
    const counter = ticket.counterId ? await this.deps.repos.counters.findById(ticket.counterId) : null
    const go = counter ? `Please go to ${counter.name}.` : "Please go to the counter."
    return {
      title: `It's your turn · ${number}`,
      body: `${go} We'll hold your place for ${holdTimeWords(business.settings.holdTimeSeconds)}.`,
      url: `/ticket/${ticket.token}`,
      tag: ticket.id,
    }
  }
}
