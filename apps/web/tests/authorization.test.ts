import { type Endpoint, type EndpointName, endpoints } from "@easyq/contracts"
import { beforeAll, describe, expect, it } from "vitest"
import { freshApp, type Person, req } from "./auth"

/**
 * The session 6 "done when": every signed-in endpoint refuses anonymous callers,
 * and owner B gets 403 on owner A's data for every endpoint. Generated from the
 * contract, so a new endpoint without a case here fails the coverage test below.
 */

type Handler = (request: Request) => Promise<Response>
const routeFiles = import.meta.glob<Record<string, Handler>>("../app/api/v1/**/route.ts", { eager: true })

/** The route module that serves an endpoint: `[x]` folders match any `:param`. */
function handlerFor(e: Endpoint): Handler {
  const segments = e.path.split("/").slice(1)
  for (const [file, mod] of Object.entries(routeFiles)) {
    const folders = file.replace("../app/api/", "").replace("/route.ts", "").split("/")
    if (folders.length !== segments.length) continue
    if (folders.every((f, i) => (f.startsWith("[") ? segments[i]!.startsWith(":") : f === segments[i]))) {
      const handler = mod[e.method]
      if (handler) return handler
    }
  }
  throw new Error(`No handler for ${e.method} ${e.path}`)
}

const signedIn = (Object.entries(endpoints) as [EndpointName, Endpoint][]).filter(([, e]) =>
  ["user", "staff", "owner"].includes(e.access),
)
const members = signedIn.filter(([, e]) => e.access !== "user")

const call = (name: EndpointName, path: string, body: unknown, as: Person | null, authorization?: string) =>
  handlerFor(endpoints[name])(req(endpoints[name].method, path, body, as, authorization))

/** Valid bodies, so a refusal can't be a validation error in disguise. */
const bodies: Partial<Record<EndpointName, unknown>> = {
  createQueue: { name: "B desk" },
  updateQueue: { isOpen: true },
  callNext: {},
  transferTicket: { queueId: "q-demo-456" },
  updateBusiness: { name: "Renamed", kind: "clinic", address: "" },
  updateSettings: { holdTimeSeconds: 200 },
  onboarding: { businessName: "Other Clinic", kind: "clinic", queues: [{ name: "General" }], counters: [], invites: [] },
  createCounter: { name: "Counter 9", queueIds: [] },
  updateCounter: { isPaused: true },
  inviteStaff: { name: "Someone", email: "someone@x.in" },
  updateStaff: { counterId: null },
}

describe("authorization", () => {
  /** Owner A is the demo business; these are its ids. */
  const a = { queue: "q-demo-123", counter: "counter-1", staff: "staff-priya", ticket: "", token: "demo-invite-vikram-0001" }

  beforeAll(async () => {
    await freshApp()
    // Owner B signs up and sets up their own business through the API.
    const res = await call("onboarding", "/v1/onboarding", bodies.onboarding, "ownerB")
    expect(res.status).toBe(200)
    const list = await (await call("listQueues", "/v1/queues", undefined, "demoOwner")).json()
    a.ticket = list.queues[0].tickets[0].id
  })

  it("covers every signed-in endpoint in the contract", () => {
    for (const [name, e] of signedIn) {
      expect(() => handlerFor(e), name).not.toThrow()
      if (e.body) expect(bodies[name], `add a valid body for ${name}`).toBeDefined()
    }
  })

  it("401 without a token or with a bad one, on every signed-in endpoint", async () => {
    for (const [name, e] of signedIn) {
      const path = e.path.replace(/:\w+/g, "x".repeat(20))
      const anonymous = await call(name, path, bodies[name], null)
      expect(anonymous.status, `${name} anonymous`).toBe(401)
      expect((await anonymous.json()).error.code).toBe("UNAUTHORIZED")
      expect((await call(name, path, bodies[name], null, "Bearer forged.token.here")).status, `${name} forged`).toBe(401)
      expect((await call(name, path, bodies[name], null, "Basic abc")).status, `${name} basic`).toBe(401)
    }
  })

  it("403 for owner B on every endpoint that names owner A's data", async () => {
    const idFor = (path: string) =>
      path.startsWith("/v1/queues/") ? a.queue
      : path.startsWith("/v1/tickets/") ? a.ticket
      : path.startsWith("/v1/counters/") ? a.counter
      : path.startsWith("/v1/staff/") ? a.staff
      : null
    const withIds = members.filter(([, e]) => e.path.includes(":"))
    expect(withIds.length).toBeGreaterThanOrEqual(12)
    for (const [name, e] of withIds) {
      const id = idFor(e.path)
      expect(id, `no owner-A id for ${e.path}`).not.toBeNull()
      const res = await call(name, e.path.replace(/:\w+/, id!), bodies[name], "ownerB")
      expect(res.status, `${name} ${e.method} ${e.path}`).toBe(403)
      expect((await res.json()).error.code).toBe("FORBIDDEN")
    }
    // And owner A's data is untouched.
    const queue = (await (await call("listQueues", "/v1/queues", undefined, "demoOwner")).json()).queues[0]
    expect(queue).toMatchObject({ id: a.queue, isOpen: true })
  })

  it("endpoints without ids only ever show the caller's own business", async () => {
    const json = async (name: EndpointName, path: string, as: Person) => (await call(name, path, undefined, as)).json()
    expect((await json("getBusiness", "/v1/business", "ownerB")).business.name).toBe("Other Clinic")
    expect((await json("listQueues", "/v1/queues", "ownerB")).queues.map((q: { name: string }) => q.name)).toEqual(["General"])
    expect((await json("listCounters", "/v1/counters", "ownerB")).counters).toEqual([])
    expect((await json("listStaff", "/v1/staff", "ownerB")).staff.map((s: { email: string }) => s.email)).toEqual(["bea@otherclinic.in"])
    expect((await json("analyticsOverview", "/v1/analytics/overview?range=today", "ownerB")).overview.businessName).toBe("Other Clinic")
    expect((await json("getBusiness", "/v1/business", "demoOwner")).business.name).toBe("easyQ Demo")
  })

  it("a signed-in person without a business sees only /me and setup", async () => {
    const me = await (await call("me", "/v1/me", undefined, "newcomer")).json()
    expect(me).toEqual({ user: { id: "user-newcomer", email: "new@person.in", name: "New Person" }, membership: null })
    for (const [name, e] of members) {
      const res = await call(name, e.path.replace(/:\w+/g, "x".repeat(20)), bodies[name], "newcomer")
      expect(res.status, name).toBe(403)
    }
  })

  it("internal job endpoints refuse everyone without the job secret, even a signed-in owner", async () => {
    const internal = (Object.entries(endpoints) as [EndpointName, Endpoint][]).filter(([, e]) => e.access === "internal")
    expect(internal.map(([name]) => name)).toEqual(["jobTick"])
    process.env.JOB_SECRET = "test-job-secret"
    try {
      for (const [name, e] of internal) {
        for (const as of [null, "demoOwner"] as const) {
          const res = await call(name, e.path, undefined, as)
          expect(res.status, `${name} as ${as}`).toBe(401)
        }
        const wrong = req(e.method, e.path, undefined, null)
        wrong.headers.set("x-job-secret", "nope")
        expect((await handlerFor(e)(wrong)).status).toBe(401)
      }
    } finally {
      delete process.env.JOB_SECRET
    }
  })

  it("every endpoint has a known access level", () => {
    for (const [name, e] of Object.entries(endpoints) as [EndpointName, Endpoint][]) {
      expect(["public", "user", "staff", "owner", "display", "internal"], name).toContain(e.access)
    }
  })

  it("an invite link makes the person staff: counter work yes, owner work no", async () => {
    const preview = await (await handlerFor(endpoints.getInvite)(req("GET", `/v1/public/invites/${a.token}`, undefined, null))).json()
    expect(preview.invite).toMatchObject({ businessName: "easyQ Demo", role: "staff" })

    const joined = await (await call("acceptInvite", `/v1/invites/${a.token}/accept`, undefined, "staffA")).json()
    expect(joined.membership).toMatchObject({ businessName: "easyQ Demo", role: "staff" })

    expect((await call("listQueues", "/v1/queues", undefined, "staffA")).status).toBe(200)
    expect((await call("updateCounter", "/v1/counters/counter-1", { isPaused: false }, "staffA")).status).toBe(200)
    for (const name of ["createQueue", "getBusiness", "listStaff", "inviteStaff", "updateSettings", "createCounter", "onboarding"] as const) {
      const res = await call(name, endpoints[name].path, bodies[name], "staffA")
      expect(res.status, name).toBe(403)
    }
    expect((await call("deleteQueue", `/v1/queues/${a.queue}`, undefined, "staffA")).status).toBe(403)
    expect((await call("removeStaff", `/v1/staff/${a.staff}`, undefined, "staffA")).status).toBe(403)
  })
})
