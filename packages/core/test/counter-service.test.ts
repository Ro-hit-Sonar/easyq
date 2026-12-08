import { describe, expect, it } from "vitest"
import { otherOwner, owner, setup, staff } from "./helpers"

async function withCounter() {
  const ctx = await setup()
  await ctx.repos.counters.create({ id: "c1", businessId: "biz-1", name: "Counter 1", queueIds: [], isActive: true, isPaused: false, createdAt: ctx.clock.now() })
  return ctx
}

describe("CounterService", () => {
  it("lists the actor's counters only", async () => {
    const { services } = await withCounter()
    expect((await services.counters.list(staff)).map((c) => c.name)).toEqual(["Counter 1"])
    expect(await services.counters.list(otherOwner)).toEqual([])
  })

  it("staff can pause and resume, but not rename", async () => {
    const { services } = await withCounter()
    expect(await services.counters.update(staff, "c1", { isPaused: true })).toMatchObject({ isPaused: true })
    expect(await services.counters.update(staff, "c1", { isPaused: false })).toMatchObject({ isPaused: false })
    await expect(services.counters.update(staff, "c1", { name: "Desk" })).rejects.toMatchObject({ code: "FORBIDDEN" })
    expect(await services.counters.update(owner, "c1", { name: "Desk" })).toMatchObject({ name: "Desk" })
  })

  it("only serves the business's own queues, and other businesses cannot change it", async () => {
    const { services } = await withCounter()
    const other = await services.queues.create(otherOwner, { name: "Elsewhere" })
    await expect(services.counters.update(owner, "c1", { queueIds: [other.id] })).rejects.toMatchObject({ code: "VALIDATION" })
    await expect(services.counters.update(otherOwner, "c1", { isPaused: true })).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
