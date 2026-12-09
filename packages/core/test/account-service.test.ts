import { describe, expect, it } from "vitest"
import type { Identity } from "../src/ports"
import { addMember, owner, setup, staff } from "./helpers"

const neha: Identity = { userId: "auth-neha", email: "neha@cityclinic.in", name: "Neha Arora" }
const priya: Identity = { userId: "auth-priya", email: "priya@cityclinic.in", name: "Priya Rao" }

const setupBody = {
  businessName: "City Clinic",
  kind: "clinic" as const,
  address: "",
  openingHours: [],
  queues: [{ name: "General", serviceMinutes: 5 }],
  counters: [{ name: "Counter 1", queues: [0] }],
  invites: [{ email: "priya@cityclinic.in", role: "staff" as const }],
}

describe("AccountService", () => {
  it("a new person has no business until onboarding makes them its owner", async () => {
    const { services } = await setup()
    expect(await services.accounts.resolve(neha)).toBeNull()
    expect((await services.accounts.me(neha)).membership).toBeNull()

    const res = await services.onboarding.run(neha, setupBody)
    expect(res.business).toMatchObject({ name: "City Clinic", slug: "city-clinic" })

    const actor = (await services.accounts.resolve(neha))!
    expect(actor).toEqual({ userId: "auth-neha", businessId: res.business.id, role: "owner" })
    const me = await services.accounts.me(neha)
    expect(me).toMatchObject({ user: { email: "neha@cityclinic.in", name: "Neha Arora" }, membership: { businessName: "City Clinic", role: "owner" } })
    const team = await services.staff.list(actor)
    expect(team.map((s) => [s.name, s.role, s.status])).toEqual([
      ["Neha Arora", "owner", "active"],
      ["Priya", "staff", "invited"],
    ])
  })

  it("running setup again reconfigures the same business", async () => {
    const { services } = await setup()
    const first = await services.onboarding.run(neha, setupBody)
    const second = await services.onboarding.run(neha, { ...setupBody, businessName: "City Clinic Pune", counters: [], invites: [] })
    expect(second.business.id).toBe(first.business.id)
    expect(second.business.name).toBe("City Clinic Pune")
  })

  it("an invite link joins the person to the team once, as the invited role", async () => {
    const { services } = await setup()
    const { staff: invited } = await services.onboarding.run(neha, setupBody)
    const path = invited[0]!.invitePath!
    expect(path).toMatch(/^\/invite\//)
    const token = path.slice("/invite/".length)

    expect(await services.accounts.previewInvite(token)).toEqual({ invite: { businessName: "City Clinic", role: "staff", email: "priya@cityclinic.in" } })
    const me = await services.accounts.acceptInvite(priya, token)
    expect(me.membership).toMatchObject({ businessName: "City Clinic", role: "staff" })
    expect(await services.accounts.resolve(priya)).toMatchObject({ role: "staff" })

    const owner = (await services.accounts.resolve(neha))!
    const member = (await services.staff.list(owner)).find((s) => s.email === "priya@cityclinic.in")!
    expect(member).toMatchObject({ status: "active", name: "Priya Rao", invitePath: null })

    // Used links and made-up links are refused.
    await expect(services.accounts.previewInvite(token)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(services.accounts.acceptInvite(priya, token)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(services.accounts.acceptInvite(priya, "made-up-token-123456")).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("an account that already belongs to a business can't accept another invite", async () => {
    const { services } = await setup()
    const { staff: invited } = await services.onboarding.run(neha, setupBody)
    const token = invited[0]!.invitePath!.slice("/invite/".length)
    await services.onboarding.run(priya, { ...setupBody, businessName: "Priya's Salon", invites: [] })
    await expect(services.accounts.acceptInvite(priya, token)).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("staff can't run setup for their business", async () => {
    const { services, repos } = await setup()
    await addMember(repos, staff)
    await expect(
      services.onboarding.run({ userId: staff.userId, email: "s@x.in", name: "" }, setupBody),
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("refreshes lastActiveAt at most every five minutes", async () => {
    const { services, repos, clock } = await setup()
    await addMember(repos, owner)
    const me = { userId: owner.userId, email: "o@x.in", name: "" }
    await services.accounts.resolve(me)
    const first = (await repos.staff.findByUserId(owner.userId))!.lastActiveAt
    clock.advance(2)
    await services.accounts.resolve(me)
    expect((await repos.staff.findByUserId(owner.userId))!.lastActiveAt).toEqual(first)
    clock.advance(4)
    await services.accounts.resolve(me)
    expect((await repos.staff.findByUserId(owner.userId))!.lastActiveAt!.getTime()).toBe(first!.getTime() + 6 * 60_000)
  })
})
