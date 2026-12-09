import { describe, expect, it } from "vitest"
import { DEFAULT_SETTINGS } from "../src/defaults"
import { isAppError } from "../src/errors"
import {
  arrivalsPerHour,
  DEMO_TICKETS_PER_DAY,
  demoFeedback,
  demoName,
  isSimulatedName,
  poisson,
  seededRandom,
  waitingBounds,
} from "../src/rules/demo"
import type { Actor } from "../src/actor"
import { identityOf, owner, setup } from "./helpers"

describe("demo traffic model", () => {
  it("brings about 185 people a day, with peaks and quieter weekends", () => {
    let week = 0
    for (let day = 0; day < 7; day++) for (let h = 0; h < 24; h++) week += arrivalsPerHour(h, day)
    expect(week / 7).toBeCloseTo(DEMO_TICKETS_PER_DAY, 0)
    expect(arrivalsPerHour(10, 3)).toBeGreaterThan(arrivalsPerHour(3, 3) * 2.5)
    expect(arrivalsPerHour(18, 3)).toBeGreaterThan(arrivalsPerHour(14, 3))
    expect(arrivalsPerHour(10, 0)).toBeLessThan(arrivalsPerHour(10, 1) * 0.7)
  })

  it("keeps about 8 to 15 waiting across three queues, most in the first", () => {
    const bounds = [0, 1, 2].map((i) => waitingBounds(i, 3))
    expect(bounds.reduce((a, b) => a + b.floor, 0)).toBe(8)
    expect(bounds.reduce((a, b) => a + b.cap, 0)).toBeGreaterThanOrEqual(15)
    expect(bounds.reduce((a, b) => a + b.cap, 0)).toBeLessThanOrEqual(16)
    expect(bounds[0]!.floor).toBeGreaterThan(bounds[2]!.floor)
  })

  it("makes up names it can recognise, and ratings around 4.5", () => {
    const random = seededRandom(3)
    for (let i = 0; i < 50; i++) expect(isSimulatedName(demoName(random))).toBe(true)
    expect(isSimulatedName("Asha")).toBe(false)
    expect(isSimulatedName("Rohan Sharma Jr")).toBe(false)
    let sum = 0
    for (let i = 0; i < 5000; i++) sum += demoFeedback(random).rating
    expect(sum / 5000).toBeGreaterThan(4.4)
    expect(sum / 5000).toBeLessThan(4.6)
  })

  it("draws Poisson counts with the right mean, and is repeatable", () => {
    const random = seededRandom(9)
    let total = 0
    for (let i = 0; i < 20_000; i++) total += poisson(random, 0.2)
    expect(total / 20_000).toBeCloseTo(0.2, 1)
    expect([seededRandom(1)(), seededRandom(1)()]).toEqual([seededRandom(1)(), seededRandom(1)()])
  })
})

const demoOwner: Actor = { userId: "u-demo", businessId: "demo-1", role: "owner" }

/** A demo business shaped like City Clinic, with an optional human at Counter 1. */
async function clinic(options: { humanAtCounter1?: boolean } = {}) {
  const ctx = await setup({ random: seededRandom(42) })
  const { repos, clock } = ctx
  await repos.businesses.create({
    id: "demo-1",
    name: "Demo Clinic",
    slug: "demo-clinic",
    kind: "clinic",
    address: "",
    timezone: "Asia/Kolkata",
    isDemo: true,
    settings: { ...DEFAULT_SETTINGS },
    displayKey: "demo-key",
    createdAt: clock.now(),
  })
  const queue = (id: string, prefix: string, serviceMinutes: number, i: number) =>
    repos.queues.create({ id, businessId: "demo-1", slug: id, name: id, prefix, isOpen: true, maxSize: null, serviceMinutes, createdAt: new Date(clock.now().getTime() + i) })
  await queue("dq-a", "A", 9, 0)
  await queue("dq-b", "B", 6, 1)
  await queue("dq-c", "C", 4, 2)
  const counter = (id: string, queueIds: string[], i: number) =>
    repos.counters.create({ id, businessId: "demo-1", name: id, queueIds, isActive: true, isPaused: false, createdAt: new Date(clock.now().getTime() + i) })
  await counter("dc-1", ["dq-a", "dq-b"], 0)
  await counter("dc-2", ["dq-a"], 1)
  await counter("dc-3", ["dq-b"], 2)
  await counter("dc-4", ["dq-c", "dq-a"], 3)
  await repos.staff.create({
    id: "ds-priya",
    businessId: "demo-1",
    userId: options.humanAtCounter1 ? "auth-demo-staff" : null,
    name: "Priya",
    email: "priya@x.in",
    role: "staff",
    counterId: "dc-1",
    status: "active",
    inviteToken: null,
    invitedAt: clock.now(),
    lastActiveAt: null,
  })
  await repos.staff.create({
    id: "ds-owner",
    businessId: "demo-1",
    userId: "u-demo",
    name: "Owner",
    email: "owner@x.in",
    role: "owner",
    counterId: null,
    status: "active",
    inviteToken: null,
    invitedAt: clock.now(),
    lastActiveAt: null,
  })
  const minutes = async (n: number) => {
    const totals = { joined: 0, called: 0, served: 0, noShows: 0, left: 0 }
    for (let i = 0; i < n; i++) {
      const r = await ctx.services.demo.simulate()
      for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += r[k]
      clock.advance(1)
    }
    return totals
  }
  const waiting = async () => {
    let n = 0
    for (const q of ["dq-a", "dq-b", "dq-c"]) n += (await repos.tickets.listWaiting(q)).length
    return n
  }
  const all = () => repos.tickets.listByBusinessDays("demo-1", "1970-01-01", "9999-12-31")
  return { ...ctx, minutes, waiting, all }
}

describe("DemoService.simulate", () => {
  it("keeps 8 to 15 people waiting and the counters calling and serving", { timeout: 30_000 }, async () => {
    const { minutes, waiting } = await clinic()
    await minutes(1)
    expect(await waiting()).toBeGreaterThanOrEqual(8)
    const totals = await minutes(240)
    expect(totals.served).toBeGreaterThan(10)
    expect(totals.called).toBeGreaterThanOrEqual(totals.served)
    const now = await waiting()
    expect(now).toBeGreaterThanOrEqual(8)
    expect(now).toBeLessThanOrEqual(16)
  })

  it("leaves a counter a real person signs in to alone", { timeout: 30_000 }, async () => {
    const { minutes, all } = await clinic({ humanAtCounter1: true })
    await minutes(120)
    expect((await all()).some((t) => t.counterId === "dc-1")).toBe(false)
    expect((await all()).some((t) => t.counterId === "dc-2")).toBe(true)
  })

  it("leaves paused counters and other businesses alone", { timeout: 30_000 }, async () => {
    const { minutes, all, repos, services } = await clinic()
    await repos.counters.update("dc-2", { isPaused: true })
    const real = await services.queues.create(owner, { name: "Real business queue" })
    await minutes(60)
    expect((await all()).some((t) => t.counterId === "dc-2")).toBe(false)
    expect(await repos.tickets.listWaiting(real.id)).toEqual([])
  })

  it("never checks in or serves a visitor who hasn't checked in", { timeout: 30_000 }, async () => {
    const { minutes, repos, services } = await clinic()
    const visitor = await services.tickets.join("dq-c", { name: "Asha" })
    await minutes(90)
    const t = (await repos.tickets.findByToken(visitor.token))!
    expect(t.status).toBe("called")
    expect(t.checkedInAt).toBeNull()
  })

  it("moves a visitor's line at full speed, at any hour", { timeout: 30_000 }, async () => {
    const { minutes, repos, services, clock } = await clinic()
    clock.set("2026-12-08T21:30:00.000Z") // 03:00 in India: the quietest hour
    await minutes(5)
    const visitor = await services.tickets.join("dq-c", { name: "Asha" })
    let waited = 0
    while ((await repos.tickets.findByToken(visitor.token))!.status === "waiting" && waited < 60) {
      await minutes(1)
      waited++
    }
    expect(waited).toBeLessThan(20)
  })

  it("always has someone being served, even at 3 am", { timeout: 30_000 }, async () => {
    const { minutes, repos, waiting, clock } = await clinic()
    clock.set("2026-12-08T21:30:00.000Z") // 03:00 in India: the quietest hour
    await minutes(1)
    let served = 0
    for (let i = 0; i < 60; i++) {
      served += (await minutes(1)).served
      expect((await repos.tickets.listActiveByBusiness("demo-1")).length, `minute ${i}`).toBeGreaterThan(0)
      expect(await waiting()).toBeGreaterThanOrEqual(8)
    }
    expect(served).toBeGreaterThan(3)
  })

  it("serves a visitor who checked in", { timeout: 30_000 }, async () => {
    const { minutes, repos, services } = await clinic()
    const visitor = await services.tickets.join("dq-c", { name: "Asha" })
    for (let i = 0; i < 90 && (await repos.tickets.findByToken(visitor.token))!.status === "waiting"; i++) await minutes(1)
    await services.tickets.checkIn(visitor.token)
    await minutes(10)
    expect((await services.tickets.getByToken(visitor.token)).stage).toBe("served")
  })

  it("runs inside the minute job", async () => {
    const { services } = await clinic()
    const result = await services.jobs.tick()
    expect(result.demo.joined).toBeGreaterThanOrEqual(8)
  })
})

describe("demo guards", () => {
  async function refused(work: Promise<unknown>) {
    const error = await work.then(
      () => null,
      (e: unknown) => e,
    )
    expect(isAppError(error) && error.code).toBe("DEMO_LOCKED")
  }

  it("refuses destructive and outward actions in the demo", async () => {
    const { services } = await clinic()
    await refused(services.queues.remove(demoOwner, "dq-a"))
    await refused(services.counters.remove(demoOwner, "dc-2"))
    await refused(services.staff.invite(demoOwner, { email: "someone@real.in", name: "", role: "staff" }))
    await refused(services.staff.remove(demoOwner, "ds-priya"))
    await refused(services.staff.update(demoOwner, "ds-priya", { role: "manager" }))
    await refused(services.business.update(demoOwner, { name: "Mine now" }))
    await refused(
      services.onboarding.run(identityOf(demoOwner), {
        businessName: "Mine",
        kind: "clinic",
        address: "",
        openingHours: [],
        queues: [{ name: "Q", serviceMinutes: 5 }],
        counters: [],
        invites: [],
      }),
    )
  })

  it("still lets visitors play with everything that resets overnight", async () => {
    const { services } = await clinic()
    expect((await services.business.updateSettings(demoOwner, { holdTimeSeconds: 300 })).holdTimeSeconds).toBe(300)
    expect((await services.queues.update(demoOwner, "dq-a", { name: "Renamed", isOpen: false })).name).toBe("Renamed")
    expect((await services.staff.update(demoOwner, "ds-priya", { counterId: "dc-2" })).counterId).toBe("dc-2")
    await services.queues.create(demoOwner, { name: "A new service" })
  })

  it("marks the demo in /me", async () => {
    const { services } = await clinic()
    expect((await services.accounts.me(identityOf(demoOwner))).membership?.isDemo).toBe(true)
    expect((await services.accounts.me(identityOf(owner))).membership).toBeNull()
  })
})

describe("demo sessions", () => {
  it("answers 501 when demo logins aren't configured", async () => {
    const { services } = await setup()
    const error = await services.demo.session("owner").catch((e: unknown) => e)
    expect(isAppError(error) && error.code).toBe("NOT_IMPLEMENTED")
  })
})
