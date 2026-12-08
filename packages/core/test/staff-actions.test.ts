import { describe, expect, it } from "vitest"
import { otherOwner, owner, setup, staff } from "./helpers"

async function withCounter() {
  const ctx = await setup()
  const queue = await ctx.services.queues.create(owner, { name: "General" })
  const lab = await ctx.services.queues.create(owner, { name: "Lab tests" })
  const counter = (id: string, name: string, queueIds: string[]) =>
    ctx.repos.counters.create({ id, businessId: "biz-1", name, queueIds, isActive: true, isPaused: false, createdAt: ctx.clock.now() })
  await counter("c1", "Counter 1", [queue.id])
  await counter("c2", "Counter 2", [queue.id])
  await counter("c3", "Counter 3", [lab.id])
  const join = async (name: string, queueId = queue.id) => {
    const t = await ctx.services.tickets.join(queueId, { name })
    ctx.clock.advance(1)
    return { token: t.token, id: (await ctx.repos.tickets.findByToken(t.token))!.id }
  }
  const view = (token: string) => ctx.services.tickets.getByToken(token)
  return { ...ctx, queue, lab, join, view }
}

describe("call next", () => {
  it("calls the head of the line to the counter; the customer sees their turn and the counter", async () => {
    const { services, queue, join, view } = await withCounter()
    const asha = await join("Asha")
    const ben = await join("Ben")
    const called = await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    expect(called).toMatchObject({ id: asha.id, status: "called", counterId: "c1", displayNumber: "A-01" })
    expect(await view(asha.token)).toMatchObject({ stage: "your_turn", counterName: "Counter 1", nowServing: "A-01" })
    expect(await view(ben.token)).toMatchObject({ position: 1, stage: "almost" })
  })

  it("returns null when nobody is waiting", async () => {
    const { services, queue } = await withCounter()
    expect(await services.tickets.callNext(staff, queue.id, {})).toBeNull()
  })

  it("works without a counter", async () => {
    const { services, queue, join, view } = await withCounter()
    const asha = await join("Asha")
    await services.tickets.callNext(owner, queue.id, {})
    expect(await view(asha.token)).toMatchObject({ stage: "your_turn", counterName: null })
  })

  it("a paused counter, or one that does not serve the queue, cannot call", async () => {
    const { services, repos, queue, join } = await withCounter()
    await join("Asha")
    await repos.counters.update("c1", { isPaused: true })
    await expect(services.tickets.callNext(staff, queue.id, { counterId: "c1" })).rejects.toMatchObject({ code: "CONFLICT" })
    await expect(services.tickets.callNext(staff, queue.id, { counterId: "c3" })).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("another business cannot call", async () => {
    const { services, queue, join } = await withCounter()
    await join("Asha")
    await expect(services.tickets.callNext(otherOwner, queue.id, {})).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})

describe("call again", () => {
  it("restarts the hold countdown", async () => {
    const { services, queue, join, view, clock } = await withCounter()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    const first = (await view(asha.token)).holdExpiresAt!
    clock.advance(1)
    await services.tickets.callAgain(staff, asha.id)
    const second = (await view(asha.token)).holdExpiresAt!
    expect(new Date(second).getTime() - new Date(first).getTime()).toBe(60_000)
  })

  it("only for a called ticket", async () => {
    const { services, join } = await withCounter()
    const asha = await join("Asha")
    await expect(services.tickets.callAgain(staff, asha.id)).rejects.toMatchObject({ code: "CONFLICT" })
  })
})

describe("no-show", () => {
  it("the customer sees the missed screen and can rejoin", async () => {
    const { services, queue, join, view } = await withCounter()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    expect(await services.tickets.markNoShow(staff, asha.id)).toMatchObject({ status: "no_show" })
    expect((await view(asha.token)).stage).toBe("missed")
    expect((await services.tickets.rejoin(asha.token)).stage).toBe("almost")
  })

  it("only for a called ticket", async () => {
    const { services, join } = await withCounter()
    const asha = await join("Asha")
    await expect(services.tickets.markNoShow(staff, asha.id)).rejects.toMatchObject({ code: "CONFLICT" })
  })
})

describe("transfer", () => {
  it("to another counter: still called, now at that counter", async () => {
    const { services, queue, join, view } = await withCounter()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    expect(await services.tickets.transfer(staff, asha.id, { counterId: "c2" })).toMatchObject({ status: "called", counterId: "c2" })
    expect(await view(asha.token)).toMatchObject({ stage: "your_turn", counterName: "Counter 2" })
  })

  it("to a counter that does not serve the queue, or a paused one, is refused", async () => {
    const { services, repos, queue, join } = await withCounter()
    const asha = await join("Asha")
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    await expect(services.tickets.transfer(staff, asha.id, { counterId: "c3" })).rejects.toMatchObject({ code: "CONFLICT" })
    await repos.counters.update("c2", { isPaused: true })
    await expect(services.tickets.transfer(staff, asha.id, { counterId: "c2" })).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("to another queue: waits there with that queue's next number, ahead of people who joined later", async () => {
    const { services, queue, lab, join, view } = await withCounter()
    const asha = await join("Asha")
    await join("Lab one", lab.id)
    await join("Lab two", lab.id)
    await services.tickets.callNext(staff, queue.id, { counterId: "c1" })
    const moved = await services.tickets.transfer(staff, asha.id, { queueId: lab.id })
    expect(moved).toMatchObject({ queueId: lab.id, status: "waiting", counterId: null, calledAt: null, displayNumber: "B-03" })
    expect(await view(asha.token)).toMatchObject({ queueName: "Lab tests", position: 1, displayNumber: "B-03" })
  })

  it("numbers stay unique per queue and day after a transfer", async () => {
    const { services, lab, join } = await withCounter()
    const asha = await join("Asha")
    await services.tickets.transfer(staff, asha.id, { queueId: lab.id })
    const next = await services.tickets.join(lab.id, { name: "Ben" })
    expect(next.displayNumber).toBe("B-02")
  })

  it("not to the same queue, and not across businesses", async () => {
    const { services, queue, join } = await withCounter()
    const asha = await join("Asha")
    await expect(services.tickets.transfer(staff, asha.id, { queueId: queue.id })).rejects.toMatchObject({ code: "CONFLICT" })
    await expect(services.tickets.transfer(otherOwner, asha.id, { queueId: queue.id })).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})

describe("move back", () => {
  it("lets the set number of people go first, once", async () => {
    const { services, join, view } = await withCounter()
    const asha = await join("Asha")
    for (const name of ["Ben", "Chen", "Dev", "Esi"]) await join(name)
    expect(await view(asha.token)).toMatchObject({ position: 1, canMoveBack: true, moveBackPlaces: 3 })
    const moved = await services.tickets.moveBack(asha.token)
    expect(moved).toMatchObject({ position: 4, canMoveBack: false })
    await expect(services.tickets.moveBack(asha.token)).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("not for the last person in line", async () => {
    const { services, join } = await withCounter()
    await join("Asha")
    const ben = await join("Ben")
    await expect(services.tickets.moveBack(ben.token)).rejects.toMatchObject({ code: "CONFLICT" })
  })
})
