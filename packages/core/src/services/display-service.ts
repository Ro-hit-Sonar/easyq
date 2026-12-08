import type { DisplayView } from "@easyq/contracts"
import { AppError, notFound } from "../errors"
import { displayNumber } from "../mappers"
import { averageWaitMinutes } from "../rules/staff"
import { serviceDay } from "../time"
import type { ServiceDeps } from "./deps"

/** How many called and waiting tickets the TV shows. */
const NOW_SERVING_LIMIT = 6
const UP_NEXT_LIMIT = 6

export class DisplayService {
  constructor(private readonly deps: ServiceDeps) {}

  /** The TV screen in the waiting area. Needs the business's display key; shows numbers, never names. */
  async get(businessId: string, key: string): Promise<DisplayView> {
    const { repos, clock } = this.deps
    const business = await repos.businesses.findById(businessId)
    if (!business) throw notFound("Display")
    if (key !== business.displayKey) throw new AppError("UNAUTHORIZED", "This display link is out of date. Copy it again from Settings.")
    const now = clock.now()
    const day = serviceDay(now, business.timezone)
    const [queues, counters] = await Promise.all([repos.queues.listByBusiness(business.id), repos.counters.listByBusiness(business.id)])

    const perQueue = await Promise.all(
      queues.map(async (q) => ({
        queue: q,
        waiting: await repos.tickets.listWaiting(q.id),
        today: await repos.tickets.listByQueueDay(q.id, day),
      })),
    )
    const counterName = (id: string | null) => (id ? (counters.find((c) => c.id === id)?.name ?? null) : null)

    const nowServing = perQueue
      .flatMap(({ queue, today }) =>
        today.filter((t) => (t.status === "called" || t.status === "serving") && t.calledAt).map((t) => ({ queue, t })),
      )
      .sort((a, b) => b.t.calledAt!.getTime() - a.t.calledAt!.getTime())
      .slice(0, NOW_SERVING_LIMIT)
      .map(({ queue, t }) => ({
        displayNumber: displayNumber(queue.prefix, t.number),
        queueName: queue.name,
        counterName: counterName(t.counterId),
        calledAt: t.calledAt!.toISOString(),
      }))

    const upNext = perQueue
      .flatMap(({ queue, waiting }) => waiting.map((t) => ({ queue, t })))
      .sort((a, b) => a.t.joinedAt.getTime() - b.t.joinedAt.getTime())
      .slice(0, UP_NEXT_LIMIT)
      .map(({ queue, t }) => ({ displayNumber: displayNumber(queue.prefix, t.number), queueName: queue.name }))

    return {
      businessName: business.name,
      venueSlug: business.slug,
      nowServing,
      upNext,
      queues: perQueue.map(({ queue, waiting }) => ({ id: queue.id, name: queue.name, isOpen: queue.isOpen, waiting: waiting.length })),
      averageWaitMinutes: averageWaitMinutes(perQueue.flatMap((p) => p.today)),
      updatedAt: now.toISOString(),
    }
  }
}
