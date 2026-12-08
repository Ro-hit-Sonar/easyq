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
import * as moveBack from "@/app/api/v1/public/tickets/[token]/move-back/route"
import * as callNext from "@/app/api/v1/queues/[id]/call-next/route"
import * as noShow from "@/app/api/v1/tickets/[id]/no-show/route"
import * as callAgain from "@/app/api/v1/tickets/[id]/call-again/route"
import * as transfer from "@/app/api/v1/tickets/[id]/transfer/route"
import * as counters from "@/app/api/v1/counters/route"
import * as counterById from "@/app/api/v1/counters/[id]/route"
import * as business from "@/app/api/v1/business/route"
import * as settings from "@/app/api/v1/business/settings/route"
import * as onboarding from "@/app/api/v1/onboarding/route"
import * as staffList from "@/app/api/v1/staff/route"
import * as staffById from "@/app/api/v1/staff/[id]/route"
import * as overview from "@/app/api/v1/analytics/overview/route"
import * as display from "@/app/api/v1/display/[businessId]/route"
import * as contact from "@/app/api/v1/public/contact/route"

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
    expect((await rest.POST(req("POST", "/v1/public/tickets/x/push"))).status).toBe(501)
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

  it("a counter runs a queue: call next, call again, no-show, transfer, pause", async () => {
    const json = async (res: Response | Promise<Response>) => (await res).json()
    const queue = (await json(queues.POST(req("POST", "/v1/queues", { name: "Counter test" })))).queue
    const list = (await json(counters.GET(req("GET", "/v1/counters")))).counters
    expect(list.map((c: { name: string }) => c.name)).toEqual(["Counter 1", "Counter 2", "Counter 3"])
    await counterById.PATCH(req("PATCH", "/v1/counters/counter-2", { queueIds: ["q-demo-123", queue.id] }))

    const asha = (await json(join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Asha" })))).ticket
    const ben = (await json(join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Ben" })))).ticket

    const called = (await json(callNext.POST(req("POST", `/v1/queues/${queue.id}/call-next`, { counterId: "counter-2" })))).ticket
    expect(called).toMatchObject({ name: "Asha", status: "called", counterId: "counter-2" })
    const view = (await json(ticket.GET(req("GET", `/v1/public/tickets/${asha.token}`)))).ticket
    expect(view).toMatchObject({ stage: "your_turn", counterName: "Counter 2" })

    expect((await callAgain.POST(req("POST", `/v1/tickets/${called.id}/call-again`))).status).toBe(200)
    expect((await json(noShow.POST(req("POST", `/v1/tickets/${called.id}/no-show`)))).ticket.status).toBe("no_show")
    expect((await json(ticket.GET(req("GET", `/v1/public/tickets/${asha.token}`)))).ticket.stage).toBe("missed")

    const benId = (await json(callNext.POST(req("POST", `/v1/queues/${queue.id}/call-next`, {})))).ticket.id
    const moved = (await json(transfer.POST(req("POST", `/v1/tickets/${benId}/transfer`, { queueId: "q-demo-456" })))).ticket
    expect(moved).toMatchObject({ queueId: "q-demo-456", status: "waiting" })
    expect((await json(ticket.GET(req("GET", `/v1/public/tickets/${ben.token}`)))).ticket.queueName).toBe("Appointments")
    expect((await transfer.POST(req("POST", `/v1/tickets/${benId}/transfer`, {}))).status).toBe(400)

    await counterById.PATCH(req("PATCH", "/v1/counters/counter-2", { isPaused: true }))
    await join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Chen" }))
    expect((await callNext.POST(req("POST", `/v1/queues/${queue.id}/call-next`, { counterId: "counter-2" }))).status).toBe(409)
    await counterById.PATCH(req("PATCH", "/v1/counters/counter-2", { isPaused: false }))
  })

  it("closing a queue stops joins; move back on the customer side", async () => {
    const json = async (res: Response | Promise<Response>) => (await res).json()
    const queue = (await json(queues.POST(req("POST", "/v1/queues", { name: "Close test" })))).queue
    const first = (await json(join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Asha" })))).ticket
    await join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Ben" }))
    expect((await json(moveBack.POST(req("POST", `/v1/public/tickets/${first.token}/move-back`)))).ticket.position).toBe(2)
    expect((await moveBack.POST(req("POST", `/v1/public/tickets/${first.token}/move-back`))).status).toBe(409)

    const closed = await json(queueById.PATCH(req("PATCH", `/v1/queues/${queue.id}`, { isOpen: false })))
    expect(closed.queue.isOpen).toBe(false)
    const refused = await join.POST(req("POST", `/v1/public/queues/${queue.id}/tickets`, { name: "Chen" }))
    expect(refused.status).toBe(409)
    expect((await refused.json()).error.code).toBe("QUEUE_CLOSED")
  })

  it("business, settings, staff, overview, display and contact", async () => {
    const json = async (res: Response | Promise<Response>) => (await res).json()
    const biz = await json(business.GET(req("GET", "/v1/business")))
    expect(biz).toMatchObject({ business: { slug: "easyq-demo" }, displayKey: "demo-display" })
    const saved = await json(settings.PATCH(req("PATCH", "/v1/business/settings", { holdTimeSeconds: 240 })))
    expect(saved.settings).toMatchObject({ holdTimeSeconds: 240, moveBackPlaces: 3 })
    expect((await settings.PATCH(req("PATCH", "/v1/business/settings", { almostTurnPosition: 0 }))).status).toBe(400)

    const team = (await json(staffList.GET(req("GET", "/v1/staff")))).staff
    expect(team.map((s: { name: string }) => s.name)).toContain("Priya Rao")
    const invited = (await json(staffList.POST(req("POST", "/v1/staff", { name: "Test Person", email: "test@x.in" })))).staff
    expect(invited).toMatchObject({ status: "invited", role: "staff" })
    expect((await staffById.DELETE(req("DELETE", `/v1/staff/${invited.id}`))).status).toBe(200)

    const o = (await json(overview.GET(req("GET", "/v1/analytics/overview?range=7d")))).overview
    expect(o).toMatchObject({ range: "7d", businessName: "easyQ Demo" })
    expect(o.liveCounters.map((c: { name: string }) => c.name)).toEqual(["Counter 1", "Counter 2", "Counter 3"])

    const tv = await display.GET(req("GET", "/v1/display/demo-business?key=demo-display"))
    expect((await tv.json()).display.nowServing[0]).toMatchObject({ counterName: "Counter 3" })
    expect((await display.GET(req("GET", "/v1/display/demo-business?key=nope"))).status).toBe(401)

    const sent = await contact.POST(req("POST", "/v1/public/contact", { name: "Neha", email: "n@x.in", businessName: "City Clinic", kind: "clinic", locations: "1" }))
    expect(await sent.json()).toEqual({ ok: true })
    expect((await contact.POST(req("POST", "/v1/public/contact", { name: "" }))).status).toBe(400)
  })

  it("onboarding adds services and counters to the owner's business", async () => {
    const res = await onboarding.POST(
      req("POST", "/v1/onboarding", {
        businessName: "easyQ Demo",
        kind: "clinic",
        queues: [{ name: "Pharmacy", serviceMinutes: 3 }],
        counters: [{ name: "Counter 4", queues: [0] }],
        invites: [{ email: "new.person@x.in", role: "manager" }],
      }),
    )
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.queues[0]).toMatchObject({ name: "Pharmacy", serviceMinutes: 3 })
    expect(body.counters[0].queueIds).toEqual([body.queues[0].id])
    expect(body.staff[0]).toMatchObject({ name: "New Person", role: "manager" })
    expect(body.business.slug).toBe("easyq-demo") // the demo keeps its links
  })
})
