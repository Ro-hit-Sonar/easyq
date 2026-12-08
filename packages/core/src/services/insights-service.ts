import type { AnalyticsOverview, AnalyticsRange } from "@easyq/contracts"
import { type Actor, assertManager } from "../actor"
import { notFound } from "../errors"
import { displayNumber } from "../mappers"
import type { TicketRecord } from "../ports"
import {
  counterStatus,
  customersPerHour,
  peakWait,
  queueLoad,
  rangeDays,
  ratingSummary,
  summarize,
} from "../rules/insights"
import { serviceDay, zonedTimeToUtc } from "../time"
import type { ServiceDeps } from "./deps"

const withCustomer = (t: TicketRecord) => t.status === "called" || t.status === "serving"

export class InsightsService {
  constructor(private readonly deps: ServiceDeps) {}

  /** The admin overview: totals for the range, compared with the period before, plus what is happening now. */
  async overview(actor: Actor, range: AnalyticsRange): Promise<AnalyticsOverview> {
    assertManager(actor)
    const { repos, clock } = this.deps
    const business = await repos.businesses.findById(actor.businessId)
    if (!business) throw notFound("Business")
    const now = clock.now()
    const tz = business.timezone
    const days = rangeDays(range, now, tz)
    const [y, m, d] = days.fromDay.split("-").map(Number) as [number, number, number]
    const since = zonedTimeToUtc({ year: y, month: m, day: d, hour: 0, minute: 0 }, tz)

    const [tickets, previous, feedback, queues, counters, staff] = await Promise.all([
      repos.tickets.listByBusinessDays(business.id, days.fromDay, days.toDay),
      repos.tickets.listByBusinessDays(business.id, days.previousFromDay, days.previousToDay),
      repos.feedback.listByBusinessSince(business.id, since),
      repos.queues.listByBusiness(business.id),
      repos.counters.listByBusiness(business.id),
      repos.staff.listByBusiness(business.id),
    ])

    const today = serviceDay(now, tz)
    const live = tickets.filter((t) => t.serviceDay === today && withCustomer(t))
    const prefixOf = new Map(queues.map((q) => [q.id, q.prefix]))
    const waitingByQueue = new Map(await Promise.all(queues.map(async (q) => [q.id, (await repos.tickets.listWaiting(q.id)).length] as const)))

    const totals = summarize(tickets)
    const before = summarize(previous)

    return {
      range,
      businessName: business.name,
      ...totals,
      waitingNow: [...waitingByQueue.values()].reduce((a, b) => a + b, 0),
      openQueues: queues.filter((q) => q.isOpen).length,
      previous: { served: before.served, avgWaitMinutes: before.avgWaitMinutes },
      customersPerHour: customersPerHour(tickets, tz),
      peakWait: peakWait(tickets, tz),
      targetWaitMinutes: business.settings.targetWaitMinutes,
      rating: ratingSummary(feedback),
      liveCounters: counters.map((c) => {
        const current = live
          .filter((t) => t.counterId === c.id)
          .sort((a, b) => b.calledAt!.getTime() - a.calledAt!.getTime())[0]
        return {
          counterId: c.id,
          name: c.name,
          staffName: staff.find((s) => s.counterId === c.id)?.name ?? null,
          nowServing: current ? displayNumber(prefixOf.get(current.queueId) ?? "?", current.number) : null,
          status: counterStatus(c, current !== undefined),
        }
      }),
      liveQueues: queues.map((q) => {
        const waiting = waitingByQueue.get(q.id) ?? 0
        const openCounters = counters.filter((c) => c.isActive && !c.isPaused && c.queueIds.includes(q.id)).length
        return { queueId: q.id, name: q.name, isOpen: q.isOpen, waiting, status: queueLoad(q.isOpen, waiting, openCounters) }
      }),
      updatedAt: now.toISOString(),
    }
  }
}
