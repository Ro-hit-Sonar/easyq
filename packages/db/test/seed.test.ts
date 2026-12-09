import { describe, expect, it } from "vitest"
import { createServices, type Repositories, silentLogger, type TicketRecord } from "@easyq/core"
import {
  buildDemoHistory,
  createInMemoryRepositories,
  DEMO_BUSINESS_ID,
  FIXTURE_BUSINESS_ID,
  FIXTURE_TICKET_TOKENS,
  seedDemo,
  seedFixture,
} from "../src"

// In the db test project a factory on globalThis gives emptied Postgres repositories instead.
const freshRepos = async (): Promise<Repositories> =>
  (globalThis as { __easyqTestRepos?: () => Promise<Repositories> }).__easyqTestRepos?.() ?? createInMemoryRepositories()

describe("seedFixture (the tests' business)", () => {
  it("creates the queues once, reachable by their old ids as slugs", async () => {
    const repos = await freshRepos()
    const services = createServices(repos, { logger: silentLogger })
    await seedFixture(repos, services)
    await seedFixture(repos, services)

    const actor = { userId: "x", businessId: FIXTURE_BUSINESS_ID, role: "owner" as const }
    const queues = await services.queues.list(actor)
    expect(queues.map((q) => [q.slug, q.tickets.length])).toEqual([
      ["demo-queue-123", 3],
      ["demo-queue-456", 2],
      ["demo-lab-tests", 4],
    ])
    expect((await repos.businesses.findById(FIXTURE_BUSINESS_ID))?.isDemo).toBe(false)
  })

  it("has a ticket for each after-the-call screen, a venue page and three counters", async () => {
    const repos = await freshRepos()
    const services = createServices(repos, { logger: silentLogger })
    await seedFixture(repos, services)
    const stage = async (token: string) => (await services.tickets.getByToken(token)).stage
    expect(await stage(FIXTURE_TICKET_TOKENS.served)).toBe("served")
    expect(await stage(FIXTURE_TICKET_TOKENS.missed)).toBe("missed")
    expect(await stage(FIXTURE_TICKET_TOKENS.checkedIn)).toBe("checked_in")
    expect(await stage(FIXTURE_TICKET_TOKENS.yourTurn)).toBe("your_turn")
    expect((await services.queues.getVenue("easyq-demo")).queues).toHaveLength(3)
    const actor = { userId: "x", businessId: FIXTURE_BUSINESS_ID, role: "staff" as const }
    expect((await services.counters.list(actor)).map((c) => c.name)).toEqual(["Counter 1", "Counter 2", "Counter 3"])
  })
})

const NOW = new Date("2026-12-09T09:30:00.000Z") // 15:00 in Bengaluru, a Wednesday

describe("City Clinic history (pnpm db:seed:demo)", () => {
  it("is two months of believable, rule-abiding data", { timeout: 60_000 }, async () => {
    const { tickets, feedback, structure } = await buildDemoHistory({ now: NOW, days: 60, seed: 7 })
    expect(structure.business).toMatchObject({ id: DEMO_BUSINESS_ID, isDemo: true, name: "City Clinic" })
    expect(structure.queues.map((q) => `${q.prefix} ${q.name}`)).toEqual(["A General consultation", "B Lab tests", "C Pharmacy"])
    expect(structure.counters).toHaveLength(4)
    expect(structure.staff.filter((s) => s.role !== "owner")).toHaveLength(4)

    // About 11,000 tickets, about 3,000 ratings averaging about 4.5.
    expect(tickets.length).toBeGreaterThan(10_000)
    expect(tickets.length).toBeLessThan(12_500)
    expect(feedback.length).toBeGreaterThan(2_600)
    expect(feedback.length).toBeLessThan(3_400)
    const avg = feedback.reduce((a, f) => a + f.rating, 0) / feedback.length
    expect(avg).toBeGreaterThan(4.35)
    expect(avg).toBeLessThan(4.65)

    // About 4% no-shows and 2% who leave.
    const share = (status: TicketRecord["status"]) => tickets.filter((t) => t.status === status).length / tickets.length
    expect(share("no_show")).toBeGreaterThan(0.03)
    expect(share("no_show")).toBeLessThan(0.05)
    expect(share("left")).toBeGreaterThan(0.01)
    expect(share("left")).toBeLessThan(0.035)

    // Every day has data; weekends are quieter; mornings and evenings are the peaks.
    const perDay = new Map<string, number>()
    for (const t of tickets) perDay.set(t.serviceDay, (perDay.get(t.serviceDay) ?? 0) + 1)
    expect(perDay.size).toBe(61)
    const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()
    const full = [...perDay].slice(1, -1)
    const mean = (rows: [string, number][]) => rows.reduce((a, [, n]) => a + n, 0) / rows.length
    expect(mean(full.filter(([d]) => weekday(d) === 0))).toBeLessThan(mean(full.filter(([d]) => weekday(d) >= 1 && weekday(d) <= 5)) * 0.8)

    // The rules held: times in order, numbers unique per queue per day, served tickets were called.
    const seen = new Set<string>()
    for (const t of tickets) {
      const key = `${t.queueId}|${t.serviceDay}|${t.number}`
      expect(seen.has(key)).toBe(false)
      seen.add(key)
      if (t.calledAt) expect(t.calledAt.getTime()).toBeGreaterThanOrEqual(t.joinedAt.getTime())
      if (t.status === "served") expect(t.servedAt!.getTime()).toBeGreaterThanOrEqual(t.calledAt!.getTime())
      expect(t.joinedAt.getTime()).toBeLessThanOrEqual(NOW.getTime())
    }

    // It ends now, mid-flow: 8 to 15 people waiting.
    const waiting = tickets.filter((t) => t.status === "waiting").length
    expect(waiting).toBeGreaterThanOrEqual(8)
    expect(waiting).toBeLessThanOrEqual(16)
  })

  it("hands Counter 1 to the demo staff login, paused and free", async () => {
    const logins = { ownerUserId: "auth-owner", staffUserId: "auth-staff" }
    const { tickets, structure } = await buildDemoHistory({ now: NOW, days: 1, logins })
    expect(structure.staff.find((s) => s.role === "owner")?.userId).toBe("auth-owner")
    expect(structure.staff.find((s) => s.counterId === "cc-counter-1")?.userId).toBe("auth-staff")
    expect(structure.counters.find((c) => c.id === "cc-counter-1")?.isPaused).toBe(true)
    expect(tickets.some((t) => t.counterId === "cc-counter-1" && (t.status === "called" || t.status === "serving"))).toBe(false)
  })

  it("seedDemo puts City Clinic into any repositories, once", async () => {
    const repos = await freshRepos()
    await seedDemo(repos, { now: NOW, days: 1 })
    await seedDemo(repos, { now: NOW, days: 1 })
    const services = createServices(repos, { logger: silentLogger })
    const venue = await services.queues.getVenue("city-clinic")
    expect(venue.queues).toHaveLength(3)
    expect(venue.waitingCount).toBeGreaterThanOrEqual(8)
  })
})
