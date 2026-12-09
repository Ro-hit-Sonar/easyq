import type { Business, Counter, Staff, PublicQueue, PublicTicket, Queue, Ticket } from "@easyq/contracts"
import type { BusinessRecord, CounterRecord, StaffRecord, QueueRecord, TicketRecord } from "./ports"
import { canMoveBack } from "./rules/staff"
import {
  averageServiceMinutes,
  estimateWaitMinutes,
  holdExpiresAt,
  latestCalled,
  nextOpening,
  ticketStage,
} from "./rules/customer"

const iso = (d: Date | null) => (d ? d.toISOString() : null)

/** "A-07", "A-31", "B-112": prefix plus a number padded to two digits. */
export const displayNumber = (prefix: string, number: number) => `${prefix}-${String(number).padStart(2, "0")}`

export function toBusiness(b: BusinessRecord): Business {
  return {
    id: b.id,
    name: b.name,
    slug: b.slug,
    kind: b.kind,
    address: b.address,
    timezone: b.timezone,
    isDemo: b.isDemo,
    createdAt: b.createdAt.toISOString(),
  }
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
    serviceMinutes: q.serviceMinutes,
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
    checkedInAt: iso(t.checkedInAt),
    servedAt: iso(t.servedAt),
  }
}

export function toCounter(c: CounterRecord): Counter {
  return { id: c.id, businessId: c.businessId, name: c.name, queueIds: c.queueIds, isActive: c.isActive, isPaused: c.isPaused }
}

export function toStaff(s: StaffRecord): Staff {
  return {
    id: s.id,
    businessId: s.businessId,
    name: s.name,
    email: s.email,
    role: s.role,
    counterId: s.counterId,
    status: s.status,
    lastActiveAt: iso(s.lastActiveAt),
    invitePath: s.status === "invited" && s.inviteToken ? `/invite/${s.inviteToken}` : null,
  }
}

/** Everything the public views are computed from: one queue's state right now. */
export interface QueueSnapshot {
  queue: QueueRecord
  business: BusinessRecord
  /** Waiting tickets in queue order. */
  waiting: TicketRecord[]
  /** All of today's tickets (any status). */
  today: TicketRecord[]
  /** The business's counters, for counter names. */
  counters: CounterRecord[]
  now: Date
}

export function toPublicTicket(
  t: TicketRecord,
  snap: QueueSnapshot,
  extra: { replacedByToken: string | null; feedbackGiven: boolean; pushKey: string | null } = {
    replacedByToken: null,
    feedbackGiven: false,
    pushKey: null,
  },
): PublicTicket {
  const { queue, business, waiting, today, counters } = snap
  const { settings } = business
  const index = t.status === "waiting" ? waiting.findIndex((w) => w.id === t.id) : -1
  const position = index >= 0 ? index + 1 : null
  const avg = averageServiceMinutes(today, queue.serviceMinutes)
  const serving = latestCalled(today)
  return {
    token: t.token,
    queueId: queue.id,
    queueSlug: queue.slug,
    queueName: queue.name,
    businessName: business.name,
    venueSlug: business.slug,
    displayNumber: displayNumber(queue.prefix, t.number),
    name: t.name,
    status: t.status,
    stage: ticketStage(t, position, settings.almostTurnPosition),
    position,
    peopleAhead: index >= 0 ? index : null,
    waitingCount: waiting.length,
    nowServing: serving ? displayNumber(queue.prefix, serving.number) : null,
    estimatedWaitMinutes: index >= 0 ? estimateWaitMinutes(index, avg) : null,
    rejoinWaitMinutes: estimateWaitMinutes(waiting.length, avg),
    almostTurnPosition: settings.almostTurnPosition,
    joinedAt: t.joinedAt.toISOString(),
    calledAt: iso(t.calledAt),
    holdExpiresAt: t.status === "called" ? iso(holdExpiresAt(t.calledAt, settings.holdTimeSeconds)) : null,
    checkedInAt: iso(t.checkedInAt),
    servedAt: iso(t.servedAt),
    replacedByToken: extra.replacedByToken,
    feedbackGiven: extra.feedbackGiven,
    counterName: t.counterId ? (counters.find((c) => c.id === t.counterId)?.name ?? null) : null,
    canMoveBack: canMoveBack(t, position, waiting.length),
    moveBackPlaces: settings.moveBackPlaces,
    pushKey: extra.pushKey,
  }
}

export function toPublicQueue(snap: QueueSnapshot): PublicQueue {
  const { queue, business, waiting, today, now } = snap
  const limit = queue.maxSize ?? business.settings.maxQueueSize
  const serving = latestCalled(today)
  return {
    id: queue.id,
    slug: queue.slug,
    name: queue.name,
    businessName: business.name,
    venueSlug: business.slug,
    welcomeMessage: business.settings.welcomeMessage,
    isOpen: queue.isOpen,
    isFull: limit !== null && waiting.length >= limit,
    waitingCount: waiting.length,
    nowServing: serving ? displayNumber(queue.prefix, serving.number) : null,
    estimatedWaitMinutes: estimateWaitMinutes(waiting.length, averageServiceMinutes(today, queue.serviceMinutes)),
    opensAt: queue.isOpen ? null : iso(nextOpening(business.settings.openingHours, now, business.timezone)),
  }
}
