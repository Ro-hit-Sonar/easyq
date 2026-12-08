import type { Business, PublicQueue, PublicTicket, Queue, Ticket } from "@easyq/contracts"
import type { BusinessRecord, QueueRecord, TicketRecord } from "./ports"

const iso = (d: Date | null) => (d ? d.toISOString() : null)

/** "A-07", "A-31", "B-112": prefix plus a number padded to two digits. */
export const displayNumber = (prefix: string, number: number) => `${prefix}-${String(number).padStart(2, "0")}`

export function toBusiness(b: BusinessRecord): Business {
  return { id: b.id, name: b.name, slug: b.slug, timezone: b.timezone, isDemo: b.isDemo, createdAt: b.createdAt.toISOString() }
}

export function toQueue(q: QueueRecord): Queue {
  return {
    id: q.id,
    businessId: q.businessId,
    slug: q.slug,
    name: q.name,
    prefix: q.prefix,
    isOpen: q.isOpen,
    maxSize: q.maxSize,
    createdAt: q.createdAt.toISOString(),
  }
}

export function toTicket(t: TicketRecord, queue: QueueRecord): Ticket {
  return {
    id: t.id,
    queueId: t.queueId,
    number: t.number,
    displayNumber: displayNumber(queue.prefix, t.number),
    name: t.name,
    status: t.status,
    counterId: t.counterId,
    joinedAt: t.joinedAt.toISOString(),
    calledAt: iso(t.calledAt),
    servedAt: iso(t.servedAt),
  }
}

export function toPublicTicket(
  t: TicketRecord,
  queue: QueueRecord,
  waiting: TicketRecord[],
): PublicTicket {
  const index = t.status === "waiting" ? waiting.findIndex((w) => w.id === t.id) : -1
  return {
    token: t.token,
    queueId: queue.id,
    queueSlug: queue.slug,
    queueName: queue.name,
    displayNumber: displayNumber(queue.prefix, t.number),
    name: t.name,
    status: t.status,
    position: index >= 0 ? index + 1 : null,
    peopleAhead: index >= 0 ? index : null,
    waitingCount: waiting.length,
    joinedAt: t.joinedAt.toISOString(),
    calledAt: iso(t.calledAt),
    servedAt: iso(t.servedAt),
  }
}

export function toPublicQueue(
  queue: QueueRecord,
  business: BusinessRecord,
  waiting: TicketRecord[],
  nowServing: TicketRecord | null,
): PublicQueue {
  const limit = queue.maxSize ?? business.settings.maxQueueSize
  return {
    id: queue.id,
    slug: queue.slug,
    name: queue.name,
    businessName: business.name,
    welcomeMessage: business.settings.welcomeMessage,
    isOpen: queue.isOpen,
    isFull: limit !== null && waiting.length >= limit,
    waitingCount: waiting.length,
    nowServing: nowServing ? displayNumber(queue.prefix, nowServing.number) : null,
  }
}
