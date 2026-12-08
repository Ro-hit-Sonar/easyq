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

  it("venue lists every queue with counts and the closed queue's next opening", async () => {
    const { services, repos } = await setup()
    const a = await services.queues.create(owner, { name: "General consultation" })
    const b = await services.queues.create(owner, { name: "Lab tests" })
    await services.tickets.join(a.id, { name: "Asha" })
    await services.tickets.join(a.id, { name: "Ben" })
    await repos.queues.update(b.id, { isOpen: false })
    const biz = (await repos.businesses.findById("biz-1"))!
    await repos.businesses.update(biz.id, { settings: { ...biz.settings, openingHours: [{ day: 3, open: "09:00", close: "17:00" }] } })

    const venue = await services.queues.getVenue("biz-1")
    expect(venue).toMatchObject({ slug: "biz-1", name: "Business biz-1", isOpen: true, waitingCount: 2 })
    expect(venue.queues.map((q) => [q.name, q.waitingCount, q.isOpen, q.estimatedWaitMinutes])).toEqual([
      ["General consultation", 2, true, 10],
      ["Lab tests", 0, false, 0],
    ])
    expect(venue.queues[0]!.opensAt).toBeNull()
    expect(venue.queues[1]!.opensAt).toBe("2026-12-09T03:30:00.000Z") // Wednesday 09:00 IST
    await expect(services.queues.getVenue("nope")).rejects.toMatchObject({ code: "NOT_FOUND" })
  })
})

describe("QueueService.update", () => {
  it("staff can close and reopen a queue; joining a closed queue is refused", async () => {
    const { services } = await setup()
    const queue = await services.queues.create(owner, { name: "Desk" })
    expect(await services.queues.update(staff, queue.id, { isOpen: false })).toMatchObject({ isOpen: false })
    await expect(services.tickets.join(queue.id, { name: "Asha" })).rejects.toMatchObject({ code: "QUEUE_CLOSED" })
    await services.queues.update(staff, queue.id, { isOpen: true })
    expect((await services.tickets.join(queue.id, { name: "Asha" })).stage).toBe("almost")
  })

  it("a lowered max size blocks new joins (max queue size)", async () => {
    const { services } = await setup()
    const queue = await services.queues.create(owner, { name: "Desk" })
    await services.tickets.join(queue.id, { name: "Asha" })
    await services.queues.update(owner, queue.id, { maxSize: 1 })
    await expect(services.tickets.join(queue.id, { name: "Ben" })).rejects.toMatchObject({ code: "QUEUE_FULL" })
    expect((await services.queues.getPublic(queue.slug)).isFull).toBe(true)
  })

  it("only the owner renames or resizes; other businesses cannot touch it", async () => {
    const { services } = await setup()
    const queue = await services.queues.create(owner, { name: "Desk" })
    await expect(services.queues.update(staff, queue.id, { name: "X" })).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(services.queues.update(staff, queue.id, { maxSize: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(services.queues.update(otherOwner, queue.id, { isOpen: false })).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("list reports today's average wait from join to call", async () => {
    const { services, clock } = await setup()
    const queue = await services.queues.create(owner, { name: "Desk" })
    await services.tickets.join(queue.id, { name: "Asha" })
    expect((await services.queues.list(owner))[0]!.averageWaitMinutes).toBeNull()
    clock.advance(6)
    await services.tickets.callNext(staff, queue.id, {})
    expect((await services.queues.list(owner))[0]!.averageWaitMinutes).toBe(6)
  })
})
