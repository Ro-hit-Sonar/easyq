import type { JobTickResponse } from "@easyq/contracts"
import type { z } from "zod"
import type { BusinessRecord } from "../ports"
import { holdExpiresAt } from "../rules/customer"
import type { ServiceDeps } from "./deps"
import type { DemoService } from "./demo-service"
import type { NotificationService } from "./notification-service"
import type { TicketService } from "./ticket-service"

/**
 * Work the minute job does (Supabase pg_cron → pg_net → POST /v1/internal/jobs/tick).
 * It works the same with nobody watching any screen.
 */
export class JobService {
  constructor(
    private readonly deps: ServiceDeps,
    private readonly tickets: TicketService,
    private readonly notifications: NotificationService,
    private readonly demo?: DemoService,
  ) {}

  /**
   * Called tickets whose hold ran out become missed (the customer sees "You missed your turn"
   * and may rejoin), and the counter that called them gets the next person, with alerts.
   */
  async tick(): Promise<z.output<typeof JobTickResponse>> {
    const now = this.deps.clock.now()
    const businesses = new Map<string, BusinessRecord | null>()
    const changedQueues = new Set<string>()
    let expired = 0
    let called = 0

    for (const ticket of await this.deps.repos.tickets.listAwaitingCheckIn()) {
      if (!businesses.has(ticket.businessId)) {
        businesses.set(ticket.businessId, await this.deps.repos.businesses.findById(ticket.businessId))
      }
      const business = businesses.get(ticket.businessId)
      const expiry = business ? holdExpiresAt(ticket.calledAt, business.settings.holdTimeSeconds) : null
      if (!expiry || expiry > now) continue

      const missed = await this.deps.repos.tickets.expireHold(ticket.id, ticket.calledAt!, { status: "missed", endedAt: now })
      if (!missed) continue
      expired++
      changedQueues.add(ticket.queueId)
      this.deps.logger.info("ticket.missed", { ticketId: ticket.id, queueId: ticket.queueId })

      if (ticket.counterId) {
        const next = await this.tickets.callNextFor(ticket.queueId, ticket.counterId)
        if (next) called++
      }
    }

    for (const queueId of changedQueues) await this.notifications.queueChanged(queueId)
    if (expired > 0) this.deps.logger.info("jobs.tick", { expired, called })
    // Then the demo clinic moves on by a minute (it calls its own alerts through TicketService).
    const demo = this.demo ? await this.demo.simulate() : { joined: 0, called: 0, served: 0, noShows: 0, left: 0 }
    return { expired, called, demo }
  }
}
