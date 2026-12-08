import { describe, expect, it } from "vitest"
import { nextToCall } from "../src/rules/staff"
import { owner, setup } from "./helpers"

// Runs on the in-memory fakes here and on Postgres from packages/db.
describe("ticket repository", () => {
  it("claimNext calls the same ticket nextToCall picks, then the one after", async () => {
    const { repos, services, clock } = await setup()
    const queue = await services.queues.create(owner, { name: "Front desk" })
    for (const name of ["Asha", "Bilal", "Chen"]) {
      await services.tickets.join(queue.id, { name })
      clock.advance(1)
    }
    const expected = nextToCall(await repos.tickets.listWaiting(queue.id))!

    const first = await repos.tickets.claimNext(queue.id, { status: "called", calledAt: clock.now() })
    expect(first).toMatchObject({ id: expected.id, name: "Asha", status: "called" })
    expect((await repos.tickets.claimNext(queue.id, { status: "called" }))?.name).toBe("Bilal")
    expect((await repos.tickets.listWaiting(queue.id)).map((t) => t.name)).toEqual(["Chen"])
  })

  it("claimNext returns null when nobody waits", async () => {
    const { repos, services } = await setup()
    const queue = await services.queues.create(owner, { name: "Front desk" })
    expect(await repos.tickets.claimNext(queue.id, { status: "called" })).toBeNull()
  })

  it("numbers tickets per queue per day, starting again on a new day", async () => {
    const { repos, services } = await setup()
    const queue = await services.queues.create(owner, { name: "Front desk" })
    expect(await repos.tickets.nextNumber(queue.id, "2026-12-08")).toBe(1)
    expect(await repos.tickets.nextNumber(queue.id, "2026-12-08")).toBe(2)
    expect(await repos.tickets.nextNumber(queue.id, "2026-12-09")).toBe(1)
  })
})
