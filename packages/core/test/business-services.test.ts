import { describe, expect, it } from "vitest"
import type { Actor } from "../src/actor"
import { otherOwner, owner, setup, staff, addMember, identityOf } from "./helpers"

const manager: Actor = { userId: "u-manager", businessId: "biz-1", role: "manager" }

describe("BusinessService", () => {
  it("owner reads the business, settings and display key; others cannot", async () => {
    const { services } = await setup()
    const res = await services.business.get(owner)
    expect(res).toMatchObject({ business: { id: "biz-1", kind: "clinic" }, displayKey: "key-biz-1" })
    expect(res.settings.moveBackPlaces).toBe(3)
    await expect(services.business.get(staff)).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("updates some settings and keeps the rest; rejects hours that close before they open", async () => {
    const { services } = await setup()
    const settings = await services.business.updateSettings(owner, { holdTimeSeconds: 180, welcomeMessage: "Hi" })
    expect(settings).toMatchObject({ holdTimeSeconds: 180, welcomeMessage: "Hi", almostTurnPosition: 2 })
    expect((await services.business.get(owner)).settings.holdTimeSeconds).toBe(180)
    await expect(
      services.business.updateSettings(owner, { openingHours: [{ day: 1, open: "18:00", close: "09:00" }] }),
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("settings change what customers see", async () => {
    const { services } = await setup()
    const queue = await services.queues.create(owner, { name: "Desk" })
    await services.business.updateSettings(owner, { almostTurnPosition: 1, moveBackPlaces: 1 })
    await services.tickets.join(queue.id, { name: "Asha" })
    const ben = await services.tickets.join(queue.id, { name: "Ben" })
    expect(ben).toMatchObject({ position: 2, stage: "waiting", moveBackPlaces: 1 })
  })

  it("renames the business", async () => {
    const { services } = await setup()
    expect(await services.business.update(owner, { name: "City Clinic", kind: "bank" })).toMatchObject({ name: "City Clinic", kind: "bank" })
  })
})

describe("StaffService", () => {
  it("invites, lists, updates and removes team members", async () => {
    const { services, repos, clock } = await setup()
    await repos.counters.create({ id: "c1", businessId: "biz-1", name: "Counter 1", queueIds: [], isActive: true, isPaused: false, createdAt: clock.now() })
    const priya = await services.staff.invite(owner, { name: "Priya Rao", email: "Priya@Clinic.in", role: "staff", counterId: "c1" })
    expect(priya).toMatchObject({ email: "priya@clinic.in", status: "invited", counterId: "c1", lastActiveAt: null })
    await expect(services.staff.invite(owner, { name: "P", email: "priya@clinic.in", role: "staff" })).rejects.toMatchObject({ code: "CONFLICT" })
    expect(await services.staff.update(owner, priya.id, { role: "manager", counterId: null })).toMatchObject({ role: "manager", counterId: null })
    await expect(services.staff.update(owner, priya.id, { counterId: "nope" })).rejects.toMatchObject({ code: "VALIDATION" })
    expect((await services.staff.list(owner)).map((s) => s.name)).toEqual(["Priya Rao"])
    await services.staff.remove(owner, priya.id)
    expect(await services.staff.list(owner)).toEqual([])
  })

  it("only the owner manages the team, within their own business", async () => {
    const { services } = await setup()
    const p = await services.staff.invite(owner, { name: "Priya", email: "p@x.in", role: "staff" })
    await expect(services.staff.invite(manager, { name: "X", email: "x@x.in", role: "staff" })).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(services.staff.remove(otherOwner, p.id)).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})

describe("CounterService create and remove", () => {
  it("creates counters for own queues and unassigns staff when one is removed", async () => {
    const { services } = await setup()
    const q = await services.queues.create(owner, { name: "Desk" })
    const counter = await services.counters.create(owner, { name: "Counter 1", queueIds: [q.id] })
    expect(counter).toMatchObject({ name: "Counter 1", queueIds: [q.id], isActive: true, isPaused: false })
    const p = await services.staff.invite(owner, { name: "Priya", email: "p@x.in", role: "staff", counterId: counter.id })
    await services.counters.remove(owner, counter.id)
    expect(await services.counters.list(owner)).toEqual([])
    expect((await services.staff.list(owner)).find((s) => s.id === p.id)?.counterId).toBeNull()
    await expect(services.counters.create(staff, { name: "X", queueIds: [] })).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("counter names are unique in a business, ignoring case", async () => {
    const { services } = await setup()
    const one = await services.counters.create(owner, { name: "Counter 1", queueIds: [] })
    const two = await services.counters.create(owner, { name: "Counter 2", queueIds: [] })
    await expect(services.counters.create(owner, { name: "counter 1", queueIds: [] })).rejects.toMatchObject({ code: "CONFLICT" })
    await expect(services.counters.update(owner, two.id, { name: "Counter 1" })).rejects.toMatchObject({ code: "CONFLICT" })
    expect(await services.counters.update(owner, one.id, { name: "Counter 1" })).toMatchObject({ name: "Counter 1" })
  })
})

describe("OnboardingService", () => {
  it("sets up the business, services, counters and invites in one go", async () => {
    const { services, repos } = await setup()
    await addMember(repos, owner)
    const res = await services.onboarding.run(identityOf(owner), {
      businessName: "City Clinic",
      kind: "clinic",
      address: "12 MG Road, Pune",
      openingHours: [{ day: 1, open: "09:00", close: "18:00" }],
      queues: [
        { name: "General consultation", serviceMinutes: 8 },
        { name: "Lab tests", serviceMinutes: 5 },
      ],
      counters: [
        { name: "Counter 1", queues: [0, 1] },
        { name: "Counter 2", queues: [0] },
      ],
      invites: [
        { email: "priya.rao@cityclinic.in", role: "staff" },
        { email: "arjun@cityclinic.in", role: "manager" },
      ],
    })
    expect(res.business).toMatchObject({ name: "City Clinic", slug: "city-clinic", address: "12 MG Road, Pune" })
    expect(res.queues.map((q) => [q.prefix, q.name, q.serviceMinutes])).toEqual([
      ["A", "General consultation", 8],
      ["B", "Lab tests", 5],
    ])
    expect(res.counters[0]!.queueIds).toEqual([res.queues[0]!.id, res.queues[1]!.id])
    expect(res.staff.map((s) => [s.name, s.role, s.status])).toEqual([
      ["Priya Rao", "staff", "invited"],
      ["Arjun", "manager", "invited"],
    ])
    expect((await services.business.get(owner)).settings.openingHours).toHaveLength(1)
    expect((await services.queues.getVenue("city-clinic")).queues).toHaveLength(2)
  })

  it("rejects a counter pointing at a missing service, and non-owners", async () => {
    const { services, repos } = await setup()
    await addMember(repos, owner)
    await addMember(repos, staff)
    const body = { businessName: "X", kind: "other" as const, address: "", openingHours: [], queues: [{ name: "A", serviceMinutes: 5 }], invites: [] }
    await expect(services.onboarding.run(identityOf(owner), { ...body, counters: [{ name: "C", queues: [3] }] })).rejects.toMatchObject({ code: "VALIDATION" })
    await expect(services.onboarding.run(identityOf(staff), { ...body, counters: [] })).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
