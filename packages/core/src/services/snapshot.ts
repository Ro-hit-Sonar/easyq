import type { QueueSnapshot } from "../mappers"
import type { BusinessRecord, QueueRecord } from "../ports"
import { serviceDay } from "../time"
import type { ServiceDeps } from "./deps"

/** Reads one queue's waiting line and today's tickets, the input to every public view. */
export async function loadSnapshot(deps: ServiceDeps, queue: QueueRecord, business: BusinessRecord): Promise<QueueSnapshot> {
  const now = deps.clock.now()
  const [waiting, today, counters] = await Promise.all([
    deps.repos.tickets.listWaiting(queue.id),
    deps.repos.tickets.listByQueueDay(queue.id, serviceDay(now, business.timezone)),
    deps.repos.counters.listByBusiness(business.id),
  ])
  return { queue, business, waiting, today, counters, now }
}
