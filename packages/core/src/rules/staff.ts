import type { TicketRecord } from "../ports"

/** The ticket call-next picks: the head of the waiting line. */
export function nextToCall<T extends Pick<TicketRecord, "id">>(waiting: T[]): T | null {
  return waiting[0] ?? null
}

/**
 * The `joinedAt` that puts a waiting ticket `places` spots further back,
 * or last when fewer than that are behind it. Position follows `joinedAt`,
 * so the ticket lands just after the one it moves behind, and before the one
 * after that. Null when the ticket is not in the line or is already last.
 */
export function moveBackJoinedAt(
  waiting: Pick<TicketRecord, "id" | "joinedAt">[],
  ticketId: string,
  places: number,
): Date | null {
  const index = waiting.findIndex((t) => t.id === ticketId)
  if (index < 0 || index === waiting.length - 1) return null
  const target = Math.min(index + places, waiting.length - 1)
  const behind = waiting[target]!.joinedAt.getTime()
  const after = waiting[target + 1]?.joinedAt.getTime()
  if (after !== undefined && after - behind >= 2) return new Date(behind + Math.floor((after - behind) / 2))
  return new Date(behind + 1)
}

/** "Move back" is offered once, to a waiting ticket with someone behind it. */
export function canMoveBack(
  ticket: Pick<TicketRecord, "status" | "movedBackAt">,
  position: number | null,
  waitingCount: number,
): boolean {
  return ticket.status === "waiting" && ticket.movedBackAt === null && position !== null && position < waitingCount
}

/**
 * Average minutes from joining to being called over today's called tickets,
 * or null when nobody has been called yet today.
 */
export function averageWaitMinutes(today: Pick<TicketRecord, "joinedAt" | "calledAt">[]): number | null {
  const waits = today.filter((t) => t.calledAt).map((t) => (t.calledAt!.getTime() - t.joinedAt.getTime()) / 60_000)
  if (waits.length === 0) return null
  return Math.round(waits.reduce((sum, w) => sum + w, 0) / waits.length)
}
