import { describe, expect, it } from "vitest"
import { createServices, DEFAULT_SETTINGS, randomIds, silentLogger, type Actor, type TicketRecord } from "@easyq/core"
import { createPrismaRepositories } from "../../src/prisma/repositories"
import { emptyTables, testDb } from "./setup"

const owner: Actor = { userId: "u-owner", businessId: "biz-1", role: "owner" }
const DAY = 86_400_000
/** A calendar day relative to today in India (the test business's time zone). */
const istDay = (offset: number) => new Date(Date.now() + 5.5 * 3_600_000 + offset * DAY).toISOString().slice(0, 10)

async function fresh() {
  await emptyTables()
  const repos = createPrismaRepositories(testDb)
  const services = createServices(repos, { logger: silentLogger, ids: randomIds })
  await repos.businesses.create({
    id: "biz-1",
    name: "Clinic",
    slug: "clinic",
    kind: "clinic",
    address: "",
    timezone: "Asia/Kolkata",
    isDemo: false,
    displayKey: "key-1",
    settings: { ...DEFAULT_SETTINGS },
    createdAt: new Date(),
  })
  const queue = await services.queues.create(owner, { name: "Front desk" })
  let n = 0
  const ticket = (day: string, status: TicketRecord["status"], extra: Partial<TicketRecord> = {}) => {
    n++
    const joinedAt = new Date(`${day}T04:00:00.000Z`)
    return repos.tickets.create({
      id: `t-${n}`,
      token: `tok-${n}`,
      businessId: "biz-1",
      queueId: queue.id,
      serviceDay: day,
      number: n,
      name: `Person ${n}`,
      status,
      counterId: null,
      joinedAt,
      calledAt: null,
      checkedInAt: null,
      servedAt: null,
      endedAt: null,
      replacedById: null,
      movedBackAt: null,
      ...extra,
    })
  }
  const sub = (ticketId: string, endpoint: string, createdAt = new Date()) =>
    repos.push.upsert({ id: endpoint, businessId: "biz-1", ticketId, endpoint, p256dh: "p", auth: "a", createdAt, almostSentAt: null, turnSentAt: null })
  return { repos, services, queue, ticket, sub }
}

const nightly = async () => (await testDb.$queryRaw<{ r: Record<string, number> }[]>`SELECT easyq.nightly() AS r`)[0]!.r

describe("push subscriptions on Postgres", () => {
  it("claims each alert exactly once under concurrency", async () => {
    const { repos, ticket, sub } = await fresh()
    await ticket(istDay(0), "waiting")
    await sub("t-1", "https://push.example.com/1")
    const results = await Promise.all(Array.from({ length: 8 }, () => repos.push.claim("https://push.example.com/1", "almost", new Date())))
    expect(results.filter(Boolean)).toHaveLength(1)
    expect(await repos.push.claim("https://push.example.com/1", "turn", new Date())).toBe(true)
  })

  it("re-subscribing the same browser moves it to the new ticket; deleting a ticket removes its subscriptions", async () => {
    const { repos, ticket, sub } = await fresh()
    await ticket(istDay(0), "waiting")
    await ticket(istDay(0), "waiting")
    await sub("t-1", "https://push.example.com/1")
    await repos.push.upsert({ id: "new-id", businessId: "biz-1", ticketId: "t-2", endpoint: "https://push.example.com/1", p256dh: "p2", auth: "a2", createdAt: new Date(), almostSentAt: null, turnSentAt: null })
    expect(await repos.push.listByTickets(["t-1"])).toEqual([])
    expect(await repos.push.listByTickets(["t-2"])).toMatchObject([{ p256dh: "p2" }])
    await repos.tickets.delete("t-2")
    expect(await testDb.pushSubscription.count()).toBe(0)
  })
})

describe("easyq.nightly()", () => {
  it("ends earlier days' leftovers and leaves today's queue alone", async () => {
    const { repos, ticket } = await fresh()
    const yesterday = istDay(-1)
    const called = new Date(`${yesterday}T05:00:00.000Z`)
    await ticket(yesterday, "waiting")
    await ticket(yesterday, "called", { calledAt: called })
    await ticket(yesterday, "serving", { calledAt: called })
    await ticket(istDay(0), "waiting")

    expect(await nightly()).toMatchObject({ ended: 3 })
    expect((await repos.tickets.findById("t-1"))!.status).toBe("left")
    expect((await repos.tickets.findById("t-2"))!.status).toBe("missed")
    expect(await repos.tickets.findById("t-3")).toMatchObject({ status: "served" })
    expect((await repos.tickets.findById("t-3"))!.servedAt).not.toBeNull()
    expect((await repos.tickets.findById("t-4"))!.status).toBe("waiting")
    expect(await nightly()).toMatchObject({ ended: 0 })
  })

  it("writes daily_stats per queue per finished day, and recomputes on a second run", async () => {
    const { queue, ticket } = await fresh()
    const day = istDay(-1)
    const at = (minutes: number) => new Date(new Date(`${day}T04:00:00.000Z`).getTime() + minutes * 60_000)
    await ticket(day, "served", { calledAt: at(10), servedAt: at(15) })
    await ticket(day, "served", { calledAt: at(20), servedAt: at(30) })
    await ticket(day, "no_show", { calledAt: at(40) })
    await ticket(day, "left")
    await ticket(istDay(0), "served", { calledAt: at(10), servedAt: at(15) })

    await nightly()
    await nightly()
    const rows = await testDb.dailyStat.findMany()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ queueId: queue.id, joined: 4, served: 2, noShows: 1, left: 1, avgWaitSeconds: 1400, avgServiceSeconds: 450 })
    expect(rows[0]!.serviceDay.toISOString().slice(0, 10)).toBe(day)
  })

  it("anonymises tickets older than 90 days", async () => {
    const { repos, ticket } = await fresh()
    await ticket(istDay(-95), "served")
    await ticket(istDay(-30), "served")
    expect(await nightly()).toMatchObject({ anonymised: 1 })
    expect((await repos.tickets.findById("t-1"))!.name).toBe("Guest")
    expect((await repos.tickets.findById("t-2"))!.name).toBe("Person 2")
  })

  it("removes push subscriptions of ended tickets and old ones", async () => {
    const { repos, ticket, sub } = await fresh()
    await ticket(istDay(0), "waiting")
    await ticket(istDay(0), "served")
    await ticket(istDay(0), "waiting")
    await sub("t-1", "https://push.example.com/keep")
    await sub("t-2", "https://push.example.com/ended")
    await sub("t-3", "https://push.example.com/old", new Date(Date.now() - 3 * DAY))
    expect(await nightly()).toMatchObject({ pushPruned: 2 })
    expect((await repos.push.listByTickets(["t-1"])).map((s) => s.endpoint)).toEqual(["https://push.example.com/keep"])
  })
})

describe("live update trigger", () => {
  it("is installed and harmless where Supabase Realtime doesn't exist", async () => {
    const { services, queue } = await fresh()
    const triggers = await testDb.$queryRaw<{ tgname: string }[]>`
      SELECT tgname FROM pg_trigger WHERE tgname LIKE '%_broadcast' ORDER BY tgname`
    expect(triggers.map((t) => t.tgname)).toEqual(["counter_queues_broadcast", "counters_broadcast", "queues_broadcast", "tickets_broadcast"])
    await expect(services.tickets.join(queue.id, { name: "Asha" })).resolves.toMatchObject({ position: 1 })
  })
})
