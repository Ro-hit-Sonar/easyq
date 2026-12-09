import { describe, expect, it } from "vitest"
import { FakePush, owner, setup, staff } from "./helpers"

const sub = (n: number) => ({ endpoint: `https://push.example.com/${n}`, keys: { p256dh: `p${n}`, auth: `a${n}` } })

async function withPush() {
  const push = new FakePush()
  const ctx = await setup({ push })
  const queue = await ctx.services.queues.create(owner, { name: "General" })
  await ctx.repos.counters.create({ id: "c1", businessId: "biz-1", name: "Counter 2", queueIds: [queue.id], isActive: true, isPaused: false, createdAt: ctx.clock.now() })
  const join = async (name: string) => {
    const t = await ctx.services.tickets.join(queue.id, { name })
    ctx.clock.advance(1)
    return t
  }
  const callNext = () => ctx.services.tickets.callNext(staff, queue.id, { counterId: "c1" })
  return { ...ctx, push, queue, join, callNext }
}

describe("NotificationService", () => {
  it("offers the VAPID key on the ticket view while alerts are on", async () => {
    const { join, services, repos } = await withPush()
    const t = await join("Asha")
    expect(t.pushKey).toBe("test-vapid-key")
    const business = (await repos.businesses.findById("biz-1"))!
    await repos.businesses.update("biz-1", { settings: { ...business.settings, pushAlerts: false } })
    expect((await services.tickets.getByToken(t.token)).pushKey).toBeNull()
  })

  it("sends 'almost' once when the customer reaches the almost position, then 'your turn' once", async () => {
    const { join, services, push, callNext, repos } = await withPush()
    await join("Asha")
    await join("Ben")
    const chen = await join("Chen")
    await services.notifications.subscribe(chen.token, sub(1))
    expect(push.sent).toHaveLength(0) // 3rd, almost position is 2

    await callNext() // Asha called; Chen is now 2nd
    expect(push.sent).toEqual([
      expect.objectContaining({ title: "Almost your turn · A-03", body: "You're 2nd in line at Business biz-1. Please head back.", url: `/ticket/${chen.token}` }),
    ])
    await callNext() // Ben called; Chen is next: no second "almost"
    expect(push.sent).toHaveLength(1)

    await callNext() // Chen called
    expect(push.sent[1]).toMatchObject({ title: "It's your turn · A-03", body: "Please go to Counter 2. We'll hold your place for 2 minutes." })
    await services.tickets.callAgain(staff, (await repos.tickets.findByToken(chen.token))!.id)
    expect(push.sent).toHaveLength(2) // calling again doesn't alert twice
  })

  it("sends what is already due straight after subscribing", async () => {
    const { join, services, push } = await withPush()
    const asha = await join("Asha")
    await services.notifications.subscribe(asha.token, sub(1))
    expect(push.sent).toEqual([expect.objectContaining({ title: "Almost your turn · A-01", body: "You're next at Business biz-1. Please head back." })])
  })

  it("alerts every browser the customer subscribed, and replaces a re-subscribed endpoint", async () => {
    const { join, services, push } = await withPush()
    const asha = await join("Asha")
    const ben = await join("Ben")
    await services.notifications.subscribe(ben.token, sub(1))
    await services.notifications.subscribe(ben.token, sub(2))
    expect(push.sent.map((s) => s.endpoint)).toEqual(["https://push.example.com/1", "https://push.example.com/2"])
    await services.notifications.subscribe(asha.token, sub(1)) // same browser now follows Asha
    await services.tickets.leave(asha.token)
    expect(push.sent).toHaveLength(3)
  })

  it("deletes a subscription the push service says is gone", async () => {
    const { join, services, push, repos } = await withPush()
    await join("Asha")
    const ben = await join("Ben")
    const chen = await join("Chen")
    push.gone.add(sub(1).endpoint)
    await services.notifications.subscribe(chen.token, sub(1))
    await services.tickets.leave(ben.token)
    const id = (await repos.tickets.findByToken(chen.token))!.id
    expect(await repos.push.listByTickets([id])).toEqual([])
  })

  it("sends nothing when the business turned alerts off, and refuses new subscriptions", async () => {
    const { join, services, push, repos } = await withPush()
    const business = (await repos.businesses.findById("biz-1"))!
    await repos.businesses.update("biz-1", { settings: { ...business.settings, pushAlerts: false } })
    const asha = await join("Asha")
    await expect(services.notifications.subscribe(asha.token, sub(1))).rejects.toMatchObject({ code: "CONFLICT" })
    expect(push.sent).toHaveLength(0)
  })

  it("refuses a ticket that has ended", async () => {
    const { join, services } = await withPush()
    const asha = await join("Asha")
    await services.tickets.leave(asha.token)
    await expect(services.notifications.subscribe(asha.token, sub(1))).rejects.toMatchObject({ code: "CONFLICT" })
    await expect(services.notifications.subscribe("nope", sub(1))).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("a failing push service never breaks the staff action", async () => {
    const { join, services, push, callNext } = await withPush()
    const asha = await join("Asha")
    await join("Ben")
    await services.notifications.subscribe(asha.token, sub(1))
    push.failing = true
    await expect(callNext()).resolves.toMatchObject({ status: "called" })
  })

  it("the minute job alerts the person called in place of a missed one", async () => {
    const { join, services, push, callNext, clock } = await withPush()
    await join("Asha")
    const ben = await join("Ben")
    await callNext()
    await services.notifications.subscribe(ben.token, sub(1)) // "almost" right away
    clock.advance(3)
    await services.jobs.tick()
    expect(push.sent.map((s) => s.title)).toEqual(["Almost your turn · A-02", "It's your turn · A-02"])
  })
})
