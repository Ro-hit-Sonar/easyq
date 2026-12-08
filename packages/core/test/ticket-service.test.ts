import { describe, expect, it } from "vitest"
import { otherOwner, owner, setup } from "./helpers"

async function withQueue(maxSize?: number) {
  const ctx = await setup()
  const queue = await ctx.services.queues.create(owner, { name: "Desk", maxSize })
  return { ...ctx, queue }
}

describe("TicketService", () => {
  it("join gives a numbered ticket and a position", async () => {
    const { services, queue, clock } = await withQueue()
    const a = await services.tickets.join(queue.id, { name: " Asha " })
    clock.advance(1)
    const b = await services.tickets.join(queue.id, { name: "Ben" })
    expect(a).toMatchObject({ name: "Asha", displayNumber: "A-01", status: "waiting", position: 1, peopleAhead: 0 })
    expect(b).toMatchObject({ displayNumber: "A-02", position: 2, peopleAhead: 1, waitingCount: 2 })
    expect(a.token).not.toBe(b.token)
  })

  it("rejects a duplicate waiting name, case-insensitively", async () => {
    const { services, queue } = await withQueue()
    await services.tickets.join(queue.id, { name: "Asha" })
    await expect(services.tickets.join(queue.id, { name: "asha" })).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("rejects joining a closed queue", async () => {
    const { services, queue, repos } = await withQueue()
    await repos.queues.update(queue.id, { isOpen: false })
    await expect(services.tickets.join(queue.id, { name: "Asha" })).rejects.toMatchObject({ code: "QUEUE_CLOSED" })
  })

  it("rejects joining a full queue", async () => {
    const { services, queue } = await withQueue(1)
    await services.tickets.join(queue.id, { name: "Asha" })
    await expect(services.tickets.join(queue.id, { name: "Ben" })).rejects.toMatchObject({ code: "QUEUE_FULL" })
  })

  it("rejects an unknown queue", async () => {
    const { services } = await withQueue()
    await expect(services.tickets.join("nope", { name: "Asha" })).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("numbers restart each day in the business time zone", async () => {
    const { services, queue, clock } = await withQueue()
    clock.set("2026-12-08T18:00:00.000Z") // 23:30 IST
    const late = await services.tickets.join(queue.id, { name: "Late" })
    clock.set("2026-12-08T18:31:00.000Z") // 00:01 IST next day
    const early = await services.tickets.join(queue.id, { name: "Early" })
    expect(late.displayNumber).toBe("A-01")
    expect(early.displayNumber).toBe("A-01")
  })

  it("positions move up after serve, leave and remove", async () => {
    const { services, queue, clock } = await withQueue()
    const names = ["Asha", "Ben", "Chen", "Dev"]
    const tickets = []
    for (const name of names) {
      tickets.push(await services.tickets.join(queue.id, { name }))
      clock.advance(1)
    }
    const list = (await services.queues.list(owner))[0]!.tickets
    const idOf = (name: string) => list.find((t) => t.name === name)!.id

    await services.tickets.markServed(owner, idOf("Asha"))
    expect((await services.tickets.getByToken(tickets[3]!.token)).position).toBe(3)

    await services.tickets.leave(tickets[1]!.token)
    expect((await services.tickets.getByToken(tickets[3]!.token)).position).toBe(2)

    await services.tickets.remove(owner, idOf("Chen"))
    const dev = await services.tickets.getByToken(tickets[3]!.token)
    expect(dev).toMatchObject({ position: 1, peopleAhead: 0, waitingCount: 1 })
  })

  it("a served or left ticket has no position", async () => {
    const { services, queue } = await withQueue()
    const a = await services.tickets.join(queue.id, { name: "Asha" })
    const left = await services.tickets.leave(a.token)
    expect(left).toMatchObject({ status: "left", position: null, peopleAhead: null })
    await expect(services.tickets.leave(a.token)).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("markServed records times and refuses finished tickets", async () => {
    const { services, queue } = await withQueue()
    await services.tickets.join(queue.id, { name: "Asha" })
    const id = (await services.queues.list(owner))[0]!.tickets[0]!.id
    const served = await services.tickets.markServed(owner, id)
    expect(served.status).toBe("served")
    expect(served.servedAt).not.toBeNull()
    await expect(services.tickets.markServed(owner, id)).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("staff actions are limited to the actor's business", async () => {
    const { services, queue } = await withQueue()
    await services.tickets.join(queue.id, { name: "Asha" })
    const id = (await services.queues.list(owner))[0]!.tickets[0]!.id
    await expect(services.tickets.markServed(otherOwner, id)).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(services.tickets.remove(otherOwner, id)).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("unknown token or id is NOT_FOUND", async () => {
    const { services } = await withQueue()
    await expect(services.tickets.getByToken("nope")).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(services.tickets.markServed(owner, "nope")).rejects.toMatchObject({ code: "NOT_FOUND" })
  })
})
