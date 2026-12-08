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

  it("public view carries stage, now serving and wait estimates", async () => {
    const { services, queue, clock } = await withQueue()
    const names = ["Asha", "Ben", "Chen", "Dev"]
    const tickets = []
    for (const name of names) {
      tickets.push(await services.tickets.join(queue.id, { name }))
      clock.advance(1)
    }
    expect(tickets[3]).toMatchObject({ stage: "waiting", estimatedWaitMinutes: 15, venueSlug: "biz-1", businessName: "Business biz-1" })
    expect(tickets[1]).toMatchObject({ stage: "almost", estimatedWaitMinutes: 5, almostTurnPosition: 2 })
    expect(tickets[0]).toMatchObject({ stage: "almost", estimatedWaitMinutes: 0, nowServing: null })
  })
})

describe("TicketService · after the call", () => {
  /** Calls one named customer directly, so a test can pick who is called. */
  async function called(ctx: Awaited<ReturnType<typeof withQueue>>, name: string) {
    const joined = await ctx.services.tickets.join(ctx.queue.id, { name })
    const record = (await ctx.repos.tickets.findByToken(joined.token))!
    await ctx.repos.tickets.update(record.id, { status: "called", calledAt: ctx.clock.now() })
    return { token: joined.token, id: record.id }
  }

  it("a called ticket is your turn, with a hold deadline and now serving", async () => {
    const ctx = await withQueue()
    const { token } = await called(ctx, "Asha")
    const view = await ctx.services.tickets.getByToken(token)
    expect(view).toMatchObject({ stage: "your_turn", nowServing: "A-01", position: null })
    expect(view.holdExpiresAt).toBe("2026-12-08T04:32:00.000Z") // 120 s default hold
  })

  it("check-in only after the call, and repeating it is harmless", async () => {
    const ctx = await withQueue()
    const waiting = await ctx.services.tickets.join(ctx.queue.id, { name: "Ben" })
    await expect(ctx.services.tickets.checkIn(waiting.token)).rejects.toMatchObject({ code: "CONFLICT" })

    const { token } = await called(ctx, "Asha")
    ctx.clock.advance(1)
    const first = await ctx.services.tickets.checkIn(token)
    expect(first).toMatchObject({ stage: "checked_in", checkedInAt: "2026-12-08T04:31:00.000Z" })
    ctx.clock.advance(1)
    expect((await ctx.services.tickets.checkIn(token)).checkedInAt).toBe(first.checkedInAt)
  })

  it("rejoin after a missed turn issues a new ticket at the back, once", async () => {
    const ctx = await withQueue()
    await ctx.services.tickets.join(ctx.queue.id, { name: "Ben" })
    ctx.clock.advance(1)
    const { token, id } = await called(ctx, "Asha")
    await ctx.repos.tickets.update(id, { status: "missed", endedAt: ctx.clock.now() })

    const before = await ctx.services.tickets.getByToken(token)
    expect(before).toMatchObject({ stage: "missed", rejoinWaitMinutes: 5, replacedByToken: null })

    ctx.clock.advance(1)
    const fresh = await ctx.services.tickets.rejoin(token)
    expect(fresh).toMatchObject({ name: "Asha", displayNumber: "A-03", stage: "almost", position: 2 })
    expect(fresh.token).not.toBe(token)

    const old = await ctx.services.tickets.getByToken(token)
    expect(old).toMatchObject({ status: "missed", replacedByToken: fresh.token })
    await expect(ctx.services.tickets.rejoin(token)).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("rejoin is refused for tickets that were not missed, or when the queue is closed", async () => {
    const ctx = await withQueue()
    const waiting = await ctx.services.tickets.join(ctx.queue.id, { name: "Ben" })
    await expect(ctx.services.tickets.rejoin(waiting.token)).rejects.toMatchObject({ code: "CONFLICT" })

    const { token, id } = await called(ctx, "Asha")
    await ctx.repos.tickets.update(id, { status: "no_show" })
    await ctx.repos.queues.update(ctx.queue.id, { isOpen: false })
    await expect(ctx.services.tickets.rejoin(token)).rejects.toMatchObject({ code: "QUEUE_CLOSED" })
  })

  it("feedback once, only after being served", async () => {
    const ctx = await withQueue()
    const { token, id } = await called(ctx, "Asha")
    await expect(ctx.services.tickets.sendFeedback(token, { rating: 5, tags: [] })).rejects.toMatchObject({ code: "CONFLICT" })

    ctx.clock.advance(4)
    await ctx.services.tickets.markServed(owner, id)
    expect((await ctx.services.tickets.getByToken(token)).feedbackGiven).toBe(false)

    await ctx.services.tickets.sendFeedback(token, { rating: 4, tags: ["Short wait"], comment: "Quick" })
    expect((await ctx.services.tickets.getByToken(token))).toMatchObject({ stage: "served", feedbackGiven: true })
    expect(await ctx.repos.feedback.findByTicket(id)).toMatchObject({ rating: 4, tags: ["Short wait"], comment: "Quick", queueId: ctx.queue.id })
    await expect(ctx.services.tickets.sendFeedback(token, { rating: 1, tags: [] })).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("served times feed the wait estimate", async () => {
    const ctx = await withQueue()
    const { id } = await called(ctx, "Asha")
    ctx.clock.advance(2)
    await ctx.services.tickets.markServed(owner, id)
    await ctx.services.tickets.join(ctx.queue.id, { name: "Ben" })
    ctx.clock.advance(1)
    const chen = await ctx.services.tickets.join(ctx.queue.id, { name: "Chen" })
    expect(chen).toMatchObject({ peopleAhead: 1, estimatedWaitMinutes: 2 })
  })
})
