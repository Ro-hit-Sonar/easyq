import { describe, expect, it } from "vitest"
import { createServices, DEFAULT_SETTINGS, randomIds, silentLogger, type Actor } from "@easyq/core"
import { createPrismaClient } from "../../src/prisma/client"
import { createPrismaRepositories } from "../../src/prisma/repositories"
import { emptyTables, testDb } from "./setup"

const owner: Actor = { userId: "u-owner", businessId: "biz-1", role: "owner" }

async function freshBusiness() {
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
  return { repos, services, queue }
}

describe("Prisma repositories on Postgres", () => {
  it("hands out unique ticket numbers when many customers join at once", async () => {
    const { repos, queue } = await freshBusiness()
    const numbers = await Promise.all(Array.from({ length: 20 }, () => repos.tickets.nextNumber(queue.id, "2026-12-08")))
    expect([...numbers].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
  })

  it("never calls the same customer to two counters (FOR UPDATE SKIP LOCKED)", async () => {
    const { repos, services, queue } = await freshBusiness()
    for (const name of ["Asha", "Bilal", "Chen", "Dev", "Esha"]) await services.tickets.join(queue.id, { name })

    const claims = await Promise.all(Array.from({ length: 7 }, () => repos.tickets.claimNext(queue.id, { status: "called" })))
    const called = claims.filter((t) => t !== null).map((t) => t.name)
    expect(called.sort()).toEqual(["Asha", "Bilal", "Chen", "Dev", "Esha"])
    expect(claims.filter((t) => t === null)).toHaveLength(2)
  })

  it("keeps everything after a restart (a brand-new client)", async () => {
    const { services, queue } = await freshBusiness()
    const joined = await services.tickets.join(queue.id, { name: "Asha" })

    const restarted = createPrismaClient(process.env.TEST_DATABASE_URL!, { maxConnections: 1 })
    try {
      const again = createServices(createPrismaRepositories(restarted), { logger: silentLogger })
      const ticket = await again.tickets.getByToken(joined.token)
      expect(ticket).toMatchObject({ displayNumber: "A-01", position: 1 })
      expect((await again.queues.getPublic(queue.slug)).waitingCount).toBe(1)
    } finally {
      await restarted.$disconnect()
    }
  })

  it("records ticket history in ticket_events through the database trigger", async () => {
    const { services, queue } = await freshBusiness()
    const joined = await services.tickets.join(queue.id, { name: "Asha" })
    const called = (await services.tickets.callNext(owner, queue.id, {}))!
    await services.tickets.markServed(owner, called.id)

    const events = await testDb.ticketEvent.findMany({ where: { ticket: { token: joined.token } }, orderBy: { id: "asc" } })
    expect(events.map((e) => [e.type, e.fromStatus, e.toStatus])).toEqual([
      ["created", null, "waiting"],
      ["status_changed", "waiting", "called"],
      ["status_changed", "called", "served"],
    ])
  })

  it("stores the service day as a date and reads it back unchanged", async () => {
    const { repos, services, queue } = await freshBusiness()
    const joined = await services.tickets.join(queue.id, { name: "Asha" })
    const record = (await repos.tickets.findByToken(joined.token))!
    expect(record.serviceDay).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(await repos.tickets.listByQueueDay(queue.id, record.serviceDay)).toHaveLength(1)
    expect(await repos.tickets.listByBusinessDays("biz-1", record.serviceDay, record.serviceDay)).toHaveLength(1)
  })
})
