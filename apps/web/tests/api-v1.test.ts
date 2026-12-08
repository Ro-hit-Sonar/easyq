import { describe, expect, it } from "vitest"
import * as health from "@/app/api/v1/health/route"
import * as queues from "@/app/api/v1/queues/route"
import * as queueById from "@/app/api/v1/queues/[id]/route"
import * as publicQueue from "@/app/api/v1/public/queues/[key]/route"
import * as join from "@/app/api/v1/public/queues/[key]/tickets/route"
import * as ticket from "@/app/api/v1/public/tickets/[token]/route"
import * as leave from "@/app/api/v1/public/tickets/[token]/leave/route"
import * as served from "@/app/api/v1/tickets/[id]/served/route"
import * as removeTicket from "@/app/api/v1/tickets/[id]/route"
import * as rest from "@/app/api/v1/[...rest]/route"
import * as venue from "@/app/api/v1/public/venues/[slug]/route"
import * as checkIn from "@/app/api/v1/public/tickets/[token]/check-in/route"
import * as rejoin from "@/app/api/v1/public/tickets/[token]/rejoin/route"
import * as feedback from "@/app/api/v1/public/tickets/[token]/feedback/route"

const req = (method: string, path: string, body?: unknown) =>
  new Request(`http://localhost/api${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "x-forwarded-for": `test-${Math.random()}` },
  })

describe("/api/v1 handlers", () => {
  it("health", async () => {
    const res = await health.GET(req("GET", "/v1/health"))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: "ok" })
  })

  it("serves the seeded demo queues", async () => {
    const res = await queues.GET(req("GET", "/v1/queues"))
    const body = await res.json()
    expect(body.queues.map((q: { slug: string }) => q.slug)).toEqual(["demo-queue-123", "demo-queue-456", "demo-lab-tests"])
  })

  it("runs a ticket through join, position, serve", async () => {
    const created = await (await queues.POST(req("POST", "/v1/queues", { name: "Test desk" }))).json()
    const { queue } = created
    const pub = await (await publicQueue.GET(req("GET", `/v1/public/queues/${queue.slug}`))).json()
    expect(pub.queue).toMatchObject({ name: "Test desk", waitingCount: 0, isOpen: true })

    const a = (await (await join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Asha" }))).json()).ticket
    const b = (await (await join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Ben" }))).json()).ticket
    expect([a.displayNumber, b.position]).toEqual(["D-01", 2])

    const list = (await (await queues.GET(req("GET", "/v1/queues"))).json()).queues
    const asha = list.find((q: { id: string }) => q.id === queue.id).tickets[0]
    expect((await served.POST(req("POST", `/v1/tickets/${asha.id}/served`))).status).toBe(200)

    const view = (await (await ticket.GET(req("GET", `/v1/public/tickets/${b.token}`))).json()).ticket
    expect(view).toMatchObject({ position: 1, peopleAhead: 0 })

    expect((await leave.POST(req("POST", `/v1/public/tickets/${b.token}/leave`))).status).toBe(200)
    expect((await queueById.DELETE(req("DELETE", `/v1/queues/${queue.id}`))).status).toBe(200)
  })

  it("returns the contract error shape", async () => {
    const bad = await join.POST(req("POST", "/v1/public/queues/q-demo-123/tickets", { name: "" }))
    expect(bad.status).toBe(400)
    expect((await bad.json()).error.code).toBe("VALIDATION")

    const notJson = await queues.POST(new Request("http://localhost/api/v1/queues", { method: "POST", body: "{" }))
    expect(notJson.status).toBe(400)

    const missing = await ticket.GET(req("GET", "/v1/public/tickets/nope"))
    expect(missing.status).toBe(404)
    expect(await missing.json()).toEqual({ error: { code: "NOT_FOUND", message: "Ticket not found" } })

    const gone = await removeTicket.DELETE(req("DELETE", "/v1/tickets/nope"))
    expect(gone.status).toBe(404)
  })

  it("501 for contract endpoints not built yet, 404 for unknown paths", async () => {
    expect((await rest.GET(req("GET", "/v1/business"))).status).toBe(501)
    expect((await rest.POST(req("POST", "/v1/queues/x/call-next"))).status).toBe(501)
    expect((await rest.GET(req("GET", "/v1/nope"))).status).toBe(404)
  })

  it("venue page lists the demo services", async () => {
    const body = await (await venue.GET(req("GET", "/v1/public/venues/easyq-demo"))).json()
    expect(body.venue).toMatchObject({ name: "easyQ Demo", isOpen: true })
    expect(body.venue.queues.map((q: { name: string }) => q.name)).toEqual(["Customer Service", "Appointments", "Lab tests"])
    expect((await venue.GET(req("GET", "/v1/public/venues/nope"))).status).toBe(404)
  })

  it("check-in, rejoin and feedback on the demo tickets", async () => {
    const turn = (await (await checkIn.POST(req("POST", "/v1/public/tickets/demo-your-turn/check-in"))).json()).ticket
    expect(turn.stage).toBe("checked_in")

    const fresh = (await (await rejoin.POST(req("POST", "/v1/public/tickets/demo-missed/rejoin"))).json()).ticket
    expect(fresh).toMatchObject({ name: "Gopal Rao", status: "waiting", queueSlug: "demo-lab-tests" })
    const again = await rejoin.POST(req("POST", "/v1/public/tickets/demo-missed/rejoin"))
    expect(again.status).toBe(409)

    const sent = await feedback.POST(req("POST", "/v1/public/tickets/demo-served/feedback", { rating: 5, tags: ["Short wait"] }))
    expect(await sent.json()).toEqual({ ok: true })
    const view = (await (await ticket.GET(req("GET", "/v1/public/tickets/demo-served"))).json()).ticket
    expect(view).toMatchObject({ stage: "served", feedbackGiven: true })

    const bad = await feedback.POST(req("POST", "/v1/public/tickets/demo-served/feedback", { rating: 9 }))
    expect(bad.status).toBe(400)
  })
})
