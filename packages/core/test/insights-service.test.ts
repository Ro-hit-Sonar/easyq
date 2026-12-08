import { describe, expect, it, vi } from "vitest"
import { owner, setup, staff } from "./helpers"

async function busyDay() {
  const ctx = await setup()
  const { services, repos, clock } = ctx
  const queue = await services.queues.create(owner, { name: "General" })
  const counter = await services.counters.create(owner, { name: "Counter 1", queueIds: [queue.id] })
  await services.staff.invite(owner, { name: "Priya Rao", email: "p@x.in", role: "staff", counterId: counter.id })
  const asha = await services.tickets.join(queue.id, { name: "Asha" })
  const ben = await services.tickets.join(queue.id, { name: "Ben" })
  await services.tickets.join(queue.id, { name: "Chen" })
  clock.advance(6)
  const a = (await services.tickets.callNext(staff, queue.id, { counterId: counter.id }))!
  clock.advance(4)
  await services.tickets.markServed(staff, a.id)
  const b = (await services.tickets.callNext(staff, queue.id, { counterId: counter.id }))!
  await services.tickets.markNoShow(staff, b.id)
  await services.tickets.sendFeedback(asha.token, { rating: 5, tags: ["Short wait"] })
  await services.tickets.callNext(staff, queue.id, { counterId: counter.id })
  return { ...ctx, queue, counter, ben }
}

describe("InsightsService.overview", () => {
  it("totals, live counters and queues, rating", async () => {
    const { services } = await busyDay()
    const o = await services.insights.overview(owner, "today")
    expect(o).toMatchObject({
      range: "today",
      businessName: "Business biz-1",
      served: 1,
      noShows: 1,
      noShowRate: 33,
      avgWaitMinutes: 9, // called after 6, 10 and 10 minutes
      waitingNow: 0,
      openQueues: 1,
      previous: { served: 0, avgWaitMinutes: null },
      targetWaitMinutes: 10,
      rating: { average: 5, count: 1, tags: [{ tag: "Short wait", count: 1 }] },
    })
    expect(o.liveCounters).toEqual([{ counterId: expect.any(String), name: "Counter 1", staffName: "Priya Rao", nowServing: "A-03", status: "serving" }])
    expect(o.liveQueues).toEqual([{ queueId: expect.any(String), name: "General", isOpen: true, waiting: 0, status: "quiet" }])
    expect(o.customersPerHour[10]!.count).toBe(3) // joined 10:00 IST
  })

  it("managers may read it, staff may not", async () => {
    const { services } = await setup()
    await expect(services.insights.overview(staff, "today")).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(services.insights.overview({ ...staff, role: "manager" }, "7d")).resolves.toMatchObject({ range: "7d", served: 0 })
  })
})

describe("DisplayService", () => {
  it("shows called numbers newest first with counters, and who is next; never names", async () => {
    const { services, queue, clock } = await setup().then(async (ctx) => {
      const queue = await ctx.services.queues.create(owner, { name: "General" })
      return { ...ctx, queue }
    })
    for (const name of ["Asha", "Ben", "Chen"]) await services.tickets.join(queue.id, { name })
    await services.tickets.callNext(staff, queue.id, {})
    clock.advance(1)
    await services.tickets.callNext(staff, queue.id, {})
    const view = await services.display.get("biz-1", "key-biz-1")
    expect(view.nowServing.map((n) => n.displayNumber)).toEqual(["A-02", "A-01"])
    expect(view.upNext).toEqual([{ displayNumber: "A-03", queueName: "General" }])
    expect(view).toMatchObject({ businessName: "Business biz-1", venueSlug: "biz-1", averageWaitMinutes: 1 })
    expect(JSON.stringify(view)).not.toContain("Asha")
    await expect(services.display.get("biz-1", "wrong")).rejects.toMatchObject({ code: "UNAUTHORIZED" })
  })
})

describe("ContactService", () => {
  it("stores a demo request", async () => {
    const { services, repos } = await setup()
    const create = vi.spyOn(repos.contacts, "create")
    await services.contact.submit({ name: "Neha", email: "Neha@X.in", businessName: "City Clinic", kind: "clinic", locations: "1" })
    expect(create).toHaveBeenCalledOnce()
    expect(create.mock.calls[0]![0].email).toBe("neha@x.in")
  })
})
