import { describe, expect, it } from "vitest"
import { AppError } from "../src/errors"
import { slugify } from "../src/services/queue-service"
import { otherOwner, owner, setup, staff } from "./helpers"

describe("QueueService", () => {
  it("creates queues with a unique slug and the next free prefix", async () => {
    const { services } = await setup()
    const a = await services.queues.create(owner, { name: "General Consultation" })
    const b = await services.queues.create(owner, { name: "Lab tests" })
    expect(a.prefix).toBe("A")
    expect(b.prefix).toBe("B")
    expect(a.slug).toMatch(/^general-consultation-/)
    expect(a.slug).not.toBe(b.slug)
    expect(a.isOpen).toBe(true)
    expect(a.businessId).toBe("biz-1")
  })

  it("only the owner can create or delete queues", async () => {
    const { services } = await setup()
    await expect(services.queues.create(staff, { name: "X" })).rejects.toMatchObject({ code: "FORBIDDEN" })
    const q = await services.queues.create(owner, { name: "X" })
    await expect(services.queues.remove(staff, q.id)).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("lists only the actor's queues, waiting tickets first in queue order", async () => {
    const { services, clock } = await setup()
    const q = await services.queues.create(owner, { name: "Front desk" })
    await services.queues.create(otherOwner, { name: "Someone else" })
    const first = await services.tickets.join(q.id, { name: "Asha" })
    clock.advance(1)
    await services.tickets.join(q.id, { name: "Ben" })
    clock.advance(1)
    await services.tickets.join(q.id, { name: "Chen" })
    const [listedFirst] = (await services.queues.list(owner))[0]!.tickets
    expect(listedFirst!.name).toBe("Asha")

    const ticketId = (await services.queues.list(owner))[0]!.tickets[0]!.id
    await services.tickets.markServed(owner, ticketId)

    const lists = await services.queues.list(owner)
    expect(lists).toHaveLength(1)
    expect(lists[0]!.tickets.map((t) => [t.name, t.status])).toEqual([
      ["Ben", "waiting"],
      ["Chen", "waiting"],
      ["Asha", "served"],
    ])
    expect(first.displayNumber).toBe("A-01")
  })

  it("removes a queue and its tickets", async () => {
    const { services } = await setup()
    const q = await services.queues.create(owner, { name: "Pharmacy" })
    const t = await services.tickets.join(q.id, { name: "Dev" })
    await services.queues.remove(owner, q.id)
    expect(await services.queues.list(owner)).toEqual([])
    await expect(services.tickets.getByToken(t.token)).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("refuses another business's queue", async () => {
    const { services } = await setup()
    const q = await services.queues.create(owner, { name: "Mine" })
    await expect(services.queues.remove(otherOwner, q.id)).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("not found errors", async () => {
    const { services } = await setup()
    await expect(services.queues.remove(owner, "nope")).rejects.toBeInstanceOf(AppError)
    await expect(services.queues.getPublic("nope")).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 })
  })

  it("public view has counts and no names", async () => {
    const { services } = await setup()
    const q = await services.queues.create(owner, { name: "Desk" })
    await services.tickets.join(q.id, { name: "Asha" })
    await services.tickets.join(q.id, { name: "Ben" })
    const view = await services.queues.getPublic(q.slug)
    expect(view).toMatchObject({ name: "Desk", waitingCount: 2, isOpen: true, isFull: false, businessName: "Business biz-1" })
    expect(JSON.stringify(view)).not.toContain("Asha")
  })

  it("slugify", () => {
    expect(slugify("  Café & Bar #1 ")).toBe("cafe-bar-1")
    expect(slugify("!!!")).toBe("queue")
  })
})
