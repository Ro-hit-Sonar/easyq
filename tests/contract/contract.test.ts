import { type Endpoint, type EndpointName, endpoints } from "@easyq/contracts"
import { beforeAll, describe, expect, it } from "vitest"
import { accounts, tokenFor } from "../support/accounts"
import { call, checked, fails, ok } from "../support/api"
import { JOB_SECRET } from "../support/env"

/**
 * The contract over HTTP: every v1 endpoint is called on a running backend at API_URL and
 * every reply is parsed with the endpoint's zod schema (errors with the error shape and the
 * status the contract gives their code). The same file runs against NestJS after the move.
 * Tests run in order and build on each other, like a day at a small clinic.
 */

const all = Object.entries(endpoints) as [EndpointName, Endpoint][]
const signedIn = all.filter(([, e]) => ["user", "staff", "owner"].includes(e.access))

let ownerA = ""
let ownerB = ""
let staff = ""

/** Owner A's clinic, filled in as the tests go. */
const a = {
  businessId: "",
  slug: "",
  displayKey: "",
  general: { id: "", slug: "" },
  lab: { id: "", slug: "" },
  pharmacy: "",
  counter: "",
  extraCounter: "",
  invitee: "",
  inviteToken: "",
  ticket: "",
}
/** Customers' ticket tokens. */
const t: Record<string, string> = {}

const join = async (queueId: string, name: string) => (await ok("joinQueue", { params: { id: queueId }, body: { name } })).ticket

beforeAll(async () => {
  ;[ownerA, ownerB, staff] = await Promise.all([tokenFor("ownerA"), tokenFor("ownerB"), tokenFor("staff")])
})

describe("system", () => {
  it("health reaches the database", async () => {
    expect(await ok("health")).toMatchObject({ status: "ok", database: "ok" })
  })
})

describe("accounts and setup", () => {
  it("a new account has no business yet", async () => {
    const me = await ok("me", { token: ownerA })
    expect(me.user.email).toBe(accounts.ownerA.email)
    expect(me.membership).toBeNull()
  })

  it("onboarding creates each owner's business", async () => {
    const setupA = await ok("onboarding", {
      token: ownerA,
      body: {
        businessName: "Contract Clinic A",
        kind: "clinic",
        queues: [{ name: "General", serviceMinutes: 5 }, { name: "Lab", serviceMinutes: 3 }],
        counters: [{ name: "Counter 1", queues: [0, 1] }],
        invites: [{ email: accounts.staff.email, role: "staff" }],
      },
    })
    a.businessId = setupA.business.id
    a.slug = setupA.business.slug
    const [general, lab] = setupA.queues
    a.general = { id: general!.id, slug: general!.slug }
    a.lab = { id: lab!.id, slug: lab!.slug }
    a.counter = setupA.counters[0]!.id
    const invite = setupA.staff.find((s) => s.email === accounts.staff.email)!
    a.inviteToken = invite.invitePath!.split("/").pop()!

    await ok("onboarding", {
      token: ownerB,
      body: { businessName: "Contract Clinic B", kind: "clinic", queues: [{ name: "Desk" }], counters: [], invites: [] },
    })
    expect((await ok("me", { token: ownerA })).membership).toMatchObject({ businessName: "Contract Clinic A", role: "owner" })
  })

  it("an invite link makes the staff account a member", async () => {
    const preview = await ok("getInvite", { params: { token: a.inviteToken } })
    expect(preview.invite).toMatchObject({ businessName: "Contract Clinic A", role: "staff" })
    const me = await ok("acceptInvite", { token: staff, params: { token: a.inviteToken } })
    expect(me.membership).toMatchObject({ businessName: "Contract Clinic A", role: "staff" })
  })
})

describe("owner settings", () => {
  it("business, settings and display key", async () => {
    const got = await ok("getBusiness", { token: ownerA })
    a.displayKey = got.displayKey
    await ok("updateBusiness", { token: ownerA, body: { name: "Contract Clinic A", kind: "clinic", address: "1 Test Road" } })
    const { settings } = await ok("updateSettings", { token: ownerA, body: { holdTimeSeconds: 120, pushAlerts: true } })
    expect(settings.holdTimeSeconds).toBe(120)
  })

  it("queues and counters", async () => {
    a.pharmacy = (await ok("createQueue", { token: ownerA, body: { name: "Pharmacy" } })).queue.id
    await ok("updateQueue", { token: staff, params: { id: a.pharmacy }, body: { isOpen: false } })
    expect((await ok("listQueues", { token: staff })).queues.map((q) => q.name)).toEqual(["General", "Lab", "Pharmacy"])
    a.extraCounter = (await ok("createCounter", { token: ownerA, body: { name: "Counter 2", queueIds: [a.general.id] } })).counter.id
    await ok("updateCounter", { token: staff, params: { id: a.counter }, body: { isPaused: false } })
    expect((await ok("listCounters", { token: staff })).counters).toHaveLength(2)
  })

  it("staff", async () => {
    a.invitee = (await ok("inviteStaff", { token: ownerA, body: { name: "Temp", email: "temp@e2e.easyq.app" } })).staff.id
    await ok("updateStaff", { token: ownerA, params: { id: a.invitee }, body: { role: "manager" } })
    const { staff: team } = await ok("listStaff", { token: ownerA })
    expect(team.map((s) => s.email).sort()).toEqual([accounts.ownerA.email, accounts.staff.email, "temp@e2e.easyq.app"].sort())
    await ok("removeStaff", { token: ownerA, params: { id: a.invitee } })
  })
})

describe("a day at the counter", () => {
  it("customers find the venue and join", async () => {
    const venue = await ok("getVenue", { params: { slug: a.slug } })
    expect(venue.venue.queues.map((q) => q.name)).toContain("General")
    expect((await ok("getPublicQueue", { params: { slug: a.general.slug } })).queue.isOpen).toBe(true)
    for (const name of ["Asha", "Bilal", "Chen", "Dara", "Eve"]) t[name] = (await join(a.general.id, name)).token
    const asha = (await ok("getTicket", { params: { token: t.Asha! } })).ticket
    expect(asha).toMatchObject({ stage: "almost", displayNumber: "A-01" })
  })

  it("turn alerts subscribe, or say they're off", async () => {
    const { ticket } = await ok("getTicket", { params: { token: t.Asha! } })
    const body = { endpoint: "https://push.example.com/contract-test", keys: { p256dh: "p256dh-key", auth: "auth-key" } }
    if (ticket.pushKey) await ok("subscribePush", { params: { token: t.Asha! }, body })
    else await fails("subscribePush", "CONFLICT", { params: { token: t.Asha! }, body })
  })

  it("move back, then call, check in, call again and serve", async () => {
    const moved = (await ok("moveBack", { params: { token: t.Asha! } })).ticket
    expect(moved.position).toBeGreaterThan(1)

    const called = (await ok("callNext", { token: staff, params: { id: a.general.id }, body: { counterId: a.counter } })).ticket!
    expect(called.name).toBe("Bilal")
    expect((await ok("getTicket", { params: { token: t.Bilal! } })).ticket).toMatchObject({ stage: "your_turn", counterName: "Counter 1" })
    await ok("checkIn", { params: { token: t.Bilal! } })
    await ok("callAgain", { token: staff, params: { id: called.id } })
    expect((await ok("markServed", { token: staff, params: { id: called.id } })).ticket.status).toBe("served")
    await ok("sendFeedback", { params: { token: t.Bilal! }, body: { rating: 5, tags: ["Short wait"] } })
  })

  it("no-show, then the customer rejoins at the back", async () => {
    const called = (await ok("callNext", { token: staff, params: { id: a.general.id }, body: { counterId: a.counter } })).ticket!
    await ok("markNoShow", { token: staff, params: { id: called.id } })
    const token = t[called.name]!
    expect((await ok("getTicket", { params: { token } })).ticket.stage).toBe("missed")
    const again = (await ok("rejoin", { params: { token } })).ticket
    expect(again).toMatchObject({ stage: "waiting", name: called.name })
    expect(again.token).not.toBe(token)
  })

  it("transfer, remove and leave", async () => {
    const called = (await ok("callNext", { token: ownerA, params: { id: a.general.id }, body: {} })).ticket!
    const moved = (await ok("transferTicket", { token: staff, params: { id: called.id }, body: { queueId: a.lab.id } })).ticket
    expect(moved).toMatchObject({ queueId: a.lab.id, status: "waiting" })
    a.ticket = moved.id
    const { queues } = await ok("listQueues", { token: staff })
    const waiting = queues.find((q) => q.id === a.general.id)!.tickets.find((x) => x.status === "waiting")!
    await ok("removeTicket", { token: staff, params: { id: waiting.id } })
    const left = await ok("leaveQueue", { params: { token: t.Eve! } })
    expect(left.ticket.stage).toBe("left")
  })

  it("the minute job runs with the secret and refuses without it", async () => {
    await fails("jobTick", "UNAUTHORIZED")
    await fails("jobTick", "UNAUTHORIZED", { headers: { "x-job-secret": "wrong" } })
    if (JOB_SECRET) {
      const tick = await ok("jobTick", { headers: { "x-job-secret": JOB_SECRET } })
      expect(tick.expired).toBeGreaterThanOrEqual(0)
    }
  })

  it("insights and the TV display", async () => {
    const { overview } = await ok("analyticsOverview", { token: ownerA, query: { range: "today" } })
    expect(overview.businessName).toBe("Contract Clinic A")
    const display = await ok("display", { params: { businessId: a.businessId }, query: { key: a.displayKey } })
    expect(display.display.businessName).toBe("Contract Clinic A")
    await fails("display", "UNAUTHORIZED", { params: { businessId: a.businessId }, query: { key: "wrong" } })
  })

  it("the contact form", async () => {
    await ok("contact", {
      body: { name: "Contract Test", email: "contact@e2e.easyq.app", businessName: "Test Co", kind: "clinic", locations: "1" },
    })
  })

  it("the demo session, or a clear 501 where the demo isn't configured", async () => {
    const { status } = await call("demoSession", { body: { role: "owner" } })
    if (status === 200) await ok("demoSession", { body: { role: "owner" } })
    else await fails("demoSession", "NOT_IMPLEMENTED", { body: { role: "owner" } })
  })

  it("deleting a counter and a queue", async () => {
    await ok("deleteCounter", { token: ownerA, params: { id: a.extraCounter } })
    await ok("deleteQueue", { token: ownerA, params: { id: a.pharmacy } })
    expect((await ok("listQueues", { token: ownerA })).queues).toHaveLength(2)
  })
})

describe("errors", () => {
  it("bad input is a 400, unknown tickets a 404", async () => {
    await fails("joinQueue", "VALIDATION", { params: { id: a.general.id }, body: { name: "" } })
    await fails("getTicket", "NOT_FOUND", { params: { token: "no-such-ticket-token-000" } })
    await fails("getPublicQueue", "NOT_FOUND", { params: { slug: "no-such-queue-000" } })
  })

  it("401 on every signed-in endpoint without a token or with a forged one", async () => {
    const bodies: Partial<Record<EndpointName, unknown>> = {
      createQueue: { name: "X" },
      updateQueue: { isOpen: true },
      callNext: {},
      transferTicket: { queueId: a.lab.id },
      updateBusiness: { name: "X", kind: "clinic", address: "" },
      updateSettings: { holdTimeSeconds: 200 },
      onboarding: { businessName: "X", kind: "clinic", queues: [{ name: "X" }], counters: [], invites: [] },
      createCounter: { name: "X", queueIds: [] },
      updateCounter: { isPaused: true },
      inviteStaff: { name: "X", email: "x@e2e.easyq.app" },
      updateStaff: { counterId: null },
    }
    for (const [name, e] of signedIn) {
      const params = Object.fromEntries([...e.path.matchAll(/:(\w+)/g)].map((m) => [m[1]!, "x".repeat(20)]))
      const query = e.query ? { range: "today" } : undefined
      await fails(name, "UNAUTHORIZED", { params, query, body: bodies[name] })
      await fails(name, "UNAUTHORIZED", { params, query, body: bodies[name], authorization: "Bearer forged.token.here" })
    }
  })

  it("owner B gets 403 on every endpoint that names owner A's data", async () => {
    const team = (await ok("listStaff", { token: ownerA })).staff
    const staffId = team.find((s) => s.email === accounts.staff.email)!.id
    const idFor = (path: string) =>
      path.startsWith("/v1/queues/") ? a.general.id
      : path.startsWith("/v1/tickets/") ? a.ticket
      : path.startsWith("/v1/counters/") ? a.counter
      : path.startsWith("/v1/staff/") ? staffId
      : null
    const bodies: Partial<Record<EndpointName, unknown>> = {
      updateQueue: { isOpen: false },
      callNext: {},
      transferTicket: { queueId: a.general.id },
      updateCounter: { isPaused: true },
      updateStaff: { role: "manager" },
    }
    const withIds = signedIn.filter(([, e]) => e.access !== "user" && e.path.includes(":"))
    expect(withIds.length).toBeGreaterThanOrEqual(12)
    for (const [name, e] of withIds) {
      const id = idFor(e.path)
      expect(id, `no owner-A id for ${e.path}`).toBeTruthy()
      await fails(name, "FORBIDDEN", { token: ownerB, params: { id: id! }, body: bodies[name] })
    }
    // Owner A's data is untouched, and B's lists only ever show B's business.
    const queues = (await ok("listQueues", { token: ownerA })).queues
    expect(queues.find((q) => q.id === a.general.id)!.isOpen).toBe(true)
    expect((await ok("listQueues", { token: ownerB })).queues.map((q) => q.name)).toEqual(["Desk"])
    expect((await ok("getBusiness", { token: ownerB })).business.name).toBe("Contract Clinic B")
  })

  it("staff can't do owner work", async () => {
    for (const name of ["getBusiness", "listStaff", "analyticsOverview"] as const) {
      await fails(name, "FORBIDDEN", { token: staff, query: name === "analyticsOverview" ? { range: "today" } : undefined })
    }
  })
})

describe("coverage", () => {
  it("every endpoint in the contract was called and its reply checked", () => {
    const missing = all.map(([name]) => name).filter((name) => !checked.has(name))
    expect(missing, "add a case for these endpoints").toEqual([])
  })
})
