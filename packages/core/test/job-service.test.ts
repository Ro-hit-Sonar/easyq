import { describe, expect, it } from "vitest"
import { owner, setup, staff } from "./helpers"

/** Default hold time is 120 s. */
async function withCounters() {
  const ctx = await setup()
  const queue = await ctx.services.queues.create(owner, { name: "General" })
  const counter = (id: string, name: string, queueIds: string[]) =>
    ctx.repos.counters.create({ id, businessId: "biz-1", name, queueIds, isActive: true, isPaused: false, createdAt: ctx.clock.now() })
  await counter("c1", "Counter 1", [queue.id])
  await counter("c2", "Counter 2", [queue.id])
  const join = async (name: string) => {
    const t = await ctx.services.tickets.join(queue.id, { name })
    ctx.clock.advance(1)
    return { token: t.token, id: (await ctx.repos.tickets.findByToken(t.token))!.id }
  }
  const status = async (id: string) => (await ctx.repos.tickets.findById(id))!
  return { ...ctx, queue, join, status }
}

describe("JobService.tick", () => {
  it("turns an expired hold into missed and calls the next person to the same counter", async () => {
    const { services, queue, join, status, clock } = await withCounters()
    const asha = await join("Asha")
    const ben = await join("Ben")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    clock.advance(2.1)
    expect(await services.jobs.tick()).toMatchObject({ expired: 1, called: 1 })
    expect(await status(asha.id)).toMatchObject({ status: "missed" })
    expect((await status(asha.id)).endedAt).not.toBeNull()
    expect(await status(ben.id)).toMatchObject({ status: "called", counterId: "c1" })
    expect((await services.tickets.getByToken(asha.token)).stage).toBe("missed")
  })

  it("does nothing before the hold time is up", async () => {
    const { services, queue, join, status, clock } = await withCounters()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    clock.advance(1.9)
    expect(await services.jobs.tick()).toMatchObject({ expired: 0, called: 0 })
    expect(await status(asha.id)).toMatchObject({ status: "called" })
  })

  it("respects the business's hold time", async () => {
    const { services, queue, join, status, clock, repos } = await withCounters()
    const business = (await repos.businesses.findById("biz-1"))!
    await repos.businesses.update("biz-1", { settings: { ...business.settings, holdTimeSeconds: 600 } })
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    clock.advance(5)
    await services.jobs.tick()
    expect(await status(asha.id)).toMatchObject({ status: "called" })
    clock.advance(6)
    await services.jobs.tick()
    expect(await status(asha.id)).toMatchObject({ status: "missed" })
  })

  it("never expires a customer who checked in", async () => {
    const { services, queue, join, status, clock } = await withCounters()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    clock.advance(1)
    await services.tickets.checkIn(asha.token)
    clock.advance(10)
    expect(await services.jobs.tick()).toMatchObject({ expired: 0, called: 0 })
    expect(await status(asha.id)).toMatchObject({ status: "called" })
  })

  it("call again restarts the hold", async () => {
    const { services, queue, join, status, clock } = await withCounters()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    clock.advance(1.5)
    await services.tickets.callAgain(staff, asha.id)
    clock.advance(1.5)
    await services.jobs.tick()
    expect(await status(asha.id)).toMatchObject({ status: "called" })
  })

  it("a paused counter does not get a new call", async () => {
    const { services, queue, join, status, clock, repos } = await withCounters()
    await join("Asha")
    const ben = await join("Ben")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    await repos.counters.update("c1", { isPaused: true })
    clock.advance(3)
    expect(await services.jobs.tick()).toMatchObject({ expired: 1, called: 0 })
    expect(await status(ben.id)).toMatchObject({ status: "waiting" })
  })

  it("a counter that already called someone else is left alone", async () => {
    const { services, queue, join, status, clock } = await withCounters()
    const asha = await join("Asha")
    const ben = await join("Ben")
    const chen = await join("Chen")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    clock.advance(1)
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    await services.tickets.checkIn(ben.token)
    clock.advance(2)
    expect(await services.jobs.tick()).toMatchObject({ expired: 1, called: 0 })
    expect(await status(asha.id)).toMatchObject({ status: "missed" })
    expect(await status(chen.id)).toMatchObject({ status: "waiting" })
  })

  it("a ticket called without a counter is missed but nobody is called in its place", async () => {
    const { services, queue, join, status, clock } = await withCounters()
    const asha = await join("Asha")
    const ben = await join("Ben")
    await services.tickets.callNext(staff, queue.id, {})
    clock.advance(3)
    expect(await services.jobs.tick()).toMatchObject({ expired: 1, called: 0 })
    expect(await status(asha.id)).toMatchObject({ status: "missed" })
    expect(await status(ben.id)).toMatchObject({ status: "waiting" })
  })

  it("a missed ticket can be rejoined", async () => {
    const { services, queue, join, clock } = await withCounters()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    clock.advance(3)
    await services.jobs.tick()
    const again = await services.tickets.rejoin(asha.token)
    expect(again).toMatchObject({ stage: "almost", position: 1 })
  })
})

describe("expireHold", () => {
  it("loses to a check-in or a call again that happened first", async () => {
    const { services, queue, join, repos, clock } = await withCounters()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    const calledAt = (await repos.tickets.findById(asha.id))!.calledAt!
    await services.tickets.checkIn(asha.token)
    expect(await repos.tickets.expireHold(asha.id, calledAt, { status: "missed" })).toBeNull()

    const ben = await join("Ben")
    await services.tickets.callNext(staff, queue.id, { counterId: "c2" })
    const benCalledAt = (await repos.tickets.findById(ben.id))!.calledAt!
    clock.advance(1)
    await services.tickets.callAgain(staff, ben.id)
    expect(await repos.tickets.expireHold(ben.id, benCalledAt, { status: "missed" })).toBeNull()
    expect(await repos.tickets.expireHold(ben.id, (await repos.tickets.findById(ben.id))!.calledAt!, { status: "missed" })).toMatchObject({
      status: "missed",
    })
  })
})
