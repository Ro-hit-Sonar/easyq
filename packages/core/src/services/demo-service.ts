import type { Actor } from "../actor"
import { AppError, isAppError } from "../errors"
import type { BusinessRecord, CounterRecord, DemoSession, DemoSignIn, QueueRecord, Random, TicketRecord } from "../ports"
import {
  arrivalsPerHour,
  demoFeedback,
  demoName,
  FEEDBACK_RATE,
  isSimulatedName,
  LEAVE_PER_MINUTE,
  poisson,
  queueShare,
  serviceMinutesFor,
  waitingBounds,
  willNoShow,
} from "../rules/demo"
import { wallTime } from "../time"
import type { ServiceDeps } from "./deps"
import type { TicketService } from "./ticket-service"

export interface DemoStepResult {
  joined: number
  called: number
  served: number
  noShows: number
  left: number
}

const empty = (): DemoStepResult => ({ joined: 0, called: 0, served: 0, noShows: 0, left: 0 })

/** A no-show is marked this long after the call, before the hold time would expire it. */
const NO_SHOW_AFTER_MINUTES = 1.5

/** A demo action can lose a race with a visitor (they called or served the same ticket first). That is fine. */
async function tolerate<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work()
  } catch (error) {
    if (isAppError(error) && (error.code === "CONFLICT" || error.code === "NOT_FOUND" || error.code === "QUEUE_FULL" || error.code === "QUEUE_CLOSED")) {
      return null
    }
    throw error
  }
}

/**
 * The demo clinic: refuses destructive actions, hands out demo sessions, and moves the
 * queues every minute so the demo is busy at any hour. Every move goes through
 * TicketService, so the simulated data obeys the same rules as real use.
 */
export class DemoService {
  constructor(
    private readonly deps: ServiceDeps,
    private readonly tickets: TicketService,
    private readonly random: Random,
    private readonly signIn: DemoSignIn | null,
  ) {}

  /** "Try the demo": a session for the shared demo owner or demo staff login. */
  async session(role: "owner" | "staff"): Promise<DemoSession> {
    const session = this.signIn ? await this.signIn.signIn(role) : null
    if (!session) throw new AppError("NOT_IMPLEMENTED", "The demo isn't available here right now")
    this.deps.logger.info("demo.session", { role })
    return session
  }

  /** Refuses `what` when the business is the shared demo. */
  async assertNotDemo(businessId: string, what: string): Promise<void> {
    await assertNotDemo(this.deps, businessId, what)
  }

  /** One simulated minute for every demo business (the minute job calls this). */
  async simulate(): Promise<DemoStepResult> {
    const total = empty()
    for (const business of await this.deps.repos.businesses.listDemo()) {
      const result = await this.step(business)
      for (const key of Object.keys(total) as (keyof DemoStepResult)[]) total[key] += result[key]
    }
    if (total.joined + total.called + total.served + total.noShows + total.left > 0) this.deps.logger.info("demo.tick", { ...total })
    return total
  }

  /**
   * One minute in one business:
   * 1. a few simulated customers walk away, and new ones arrive (Poisson, by hour and weekday),
   *    keeping each queue between its floor and cap;
   * 2. each simulated counter checks in, serves or no-shows its customer, then calls the next
   *    one while the line is above its floor;
   * 3. so the TV and counters always show someone being served: the last customer being served
   *    in the business stays at the counter until another can be called (quiet hours keep every
   *    line at its floor), which keeps the daily volume unchanged; and if nobody is called or
   *    being served at all (a no-show, or a fresh start), one free counter calls anyway and a new
   *    customer takes their place in line.
   * Counters a real person can sign in to (their staff member has a login) are left alone, and
   * so are visitors' own tickets until they check in: the hold time decides those, as for anyone.
   */
  async step(business: BusinessRecord): Promise<DemoStepResult> {
    const result = empty()
    const { repos, clock } = this.deps
    const now = clock.now()
    const actor: Actor = { userId: "demo-simulation", businessId: business.id, role: "owner" }
    const queues = (await repos.queues.listByBusiness(business.id)).filter((q) => q.isOpen)
    const local = wallTime(now, business.timezone)
    const perHour = arrivalsPerHour(local.hour, local.weekday)

    const waiting = new Map<string, number>()
    // Lines a real visitor is standing in: those move at full speed, so the visitor sees their turn come.
    const withVisitor = new Set<string>()
    for (const [i, queue] of queues.entries()) {
      const line = await repos.tickets.listWaiting(queue.id)
      if (line.some((t) => !isSimulatedName(t.name))) withVisitor.add(queue.id)
      let count = line.length
      for (const t of line) {
        if (isSimulatedName(t.name) && this.random() < LEAVE_PER_MINUTE && (await tolerate(() => this.tickets.leave(t.token)))) {
          result.left++
          count--
        }
      }
      const { floor, cap } = waitingBounds(i, queues.length)
      let arrivals = poisson(this.random, (perHour * queueShare(i, queues.length)) / 60)
      arrivals = Math.min(Math.max(arrivals, floor - count), cap - count)
      for (let n = 0; n < arrivals; n++) {
        if (await this.join(queue)) {
          result.joined++
          count++
        }
      }
      waiting.set(queue.id, count)
    }

    const humanCounters = new Set(
      (await repos.staff.listByBusiness(business.id)).filter((s) => s.userId && s.counterId).map((s) => s.counterId!),
    )
    const counters = (await repos.counters.listByBusiness(business.id)).filter(
      (c) => c.isActive && !c.isPaused && !humanCounters.has(c.id),
    )
    const active = await repos.tickets.listActiveByBusiness(business.id)
    const byId = new Map(queues.map((q) => [q.id, q]))
    // Tickets called or being served anywhere in the business, kept up to date through the loop.
    let busy = active.length
    const free: CounterRecord[] = []

    for (const counter of counters) {
      const current = active.filter((t) => t.counterId === counter.id).at(-1)
      if (current) {
        const last = busy === 1 && isSimulatedName(current.name) && current.checkedInAt !== null
        if (last && !this.pick(counter, queues, waiting, withVisitor)) continue
        if (!(await this.finish(actor, current, byId.get(current.queueId), now, result))) continue
        busy--
      }
      if (await this.callNext(counter, queues, waiting, withVisitor, false, result)) busy++
      else free.push(counter)
    }

    if (busy === 0) {
      for (const counter of free) {
        const queueId = await this.callNext(counter, queues, waiting, withVisitor, true, result)
        if (!queueId) continue
        if (await this.join(byId.get(queueId)!)) result.joined++
        break
      }
    }
    return result
  }

  /** Calls the next customer to `counter` from the line `pick` chooses; the line's id when someone was called. */
  private async callNext(
    counter: CounterRecord,
    queues: QueueRecord[],
    waiting: Map<string, number>,
    withVisitor: Set<string>,
    belowFloor: boolean,
    result: DemoStepResult,
  ): Promise<string | null> {
    const queueId = this.pick(counter, queues, waiting, withVisitor, belowFloor)
    if (!queueId) return null
    const next = await this.tickets.callNextFor(queueId, counter.id)
    if (!next) return null
    result.called++
    waiting.set(queueId, (waiting.get(queueId) ?? 1) - 1)
    return queueId
  }

  /** Moves the counter's current customer along. True when the counter is now free. */
  private async finish(actor: Actor, ticket: TicketRecord, queue: QueueRecord | undefined, now: Date, result: DemoStepResult): Promise<boolean> {
    const minutes = (from: Date | null) => (from ? (now.getTime() - from.getTime()) / 60_000 : 0)
    const simulated = isSimulatedName(ticket.name)
    if (ticket.status === "called" && !ticket.checkedInAt) {
      // A visitor's own ticket: they check in themselves, or the hold time runs out.
      if (!simulated) return false
      if (willNoShow(ticket.id)) {
        if (minutes(ticket.calledAt) < NO_SHOW_AFTER_MINUTES) return false
        if (await tolerate(() => this.tickets.markNoShow(actor, ticket.id))) result.noShows++
        return true
      }
      await tolerate(() => this.tickets.checkIn(ticket.token))
      return false
    }
    const started = ticket.checkedInAt ?? ticket.calledAt
    if (minutes(started) < serviceMinutesFor(ticket.id, queue?.serviceMinutes ?? 5)) return false
    if (!(await tolerate(() => this.tickets.markServed(actor, ticket.id)))) return true
    result.served++
    if (simulated && this.random() < FEEDBACK_RATE) await tolerate(() => this.tickets.sendFeedback(ticket.token, demoFeedback(this.random)))
    return true
  }

  /**
   * The counter's queue with the most people above its floor (no floor while a visitor waits in it),
   * or null when every line is at its floor. Calling only above the floor keeps 8 or more waiting
   * and the daily volume steady; new simulated arrivals top a line back up after a visitor's call.
   * With `belowFloor`, any non-empty line counts: the longest one wins.
   */
  private pick(
    counter: CounterRecord,
    queues: QueueRecord[],
    waiting: Map<string, number>,
    withVisitor: Set<string>,
    belowFloor = false,
  ): string | null {
    let best: string | null = null
    let bestOver = 0
    for (const [i, queue] of queues.entries()) {
      if (!counter.queueIds.includes(queue.id)) continue
      const floor = belowFloor || withVisitor.has(queue.id) ? 0 : waitingBounds(i, queues.length).floor
      const over = (waiting.get(queue.id) ?? 0) - floor
      if (over > bestOver) {
        best = queue.id
        bestOver = over
      }
    }
    return best
  }

  /** A new simulated customer; a name already waiting is retried with another. */
  private async join(queue: QueueRecord): Promise<boolean> {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (await tolerate(() => this.tickets.join(queue.id, { name: demoName(this.random) }))) return true
    }
    return false
  }
}

/** Refuses `what` for the shared demo: things that can't be undone or that reach real people. */
export async function assertNotDemo(deps: ServiceDeps, businessId: string, what: string): Promise<void> {
  const business = await deps.repos.businesses.findById(businessId)
  if (business?.isDemo) throw new AppError("DEMO_LOCKED", `${what} is turned off in the demo. Everything else resets overnight.`)
}
