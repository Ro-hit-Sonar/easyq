import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { freshApp, req } from "./auth"
import * as tick from "@/app/api/v1/internal/jobs/tick/route"
import * as join from "@/app/api/v1/public/queues/[key]/tickets/route"
import * as ticket from "@/app/api/v1/public/tickets/[token]/route"
import * as push from "@/app/api/v1/public/tickets/[token]/push/route"
import * as callNext from "@/app/api/v1/queues/[id]/call-next/route"

const SECRET = "test-job-secret"

function tickRequest(secret?: string) {
  const request = req("POST", "/v1/internal/jobs/tick", undefined, null)
  if (secret !== undefined) request.headers.set("x-job-secret", secret)
  return request
}

describe("POST /v1/internal/jobs/tick", () => {
  beforeEach(() => {
    process.env.JOB_SECRET = SECRET
  })
  afterEach(() => {
    delete process.env.JOB_SECRET
  })

  it("refuses a missing or wrong secret, and everyone when no secret is configured", async () => {
    await freshApp()
    expect((await tick.POST(tickRequest())).status).toBe(401)
    expect((await tick.POST(tickRequest("wrong"))).status).toBe(401)
    delete process.env.JOB_SECRET
    expect((await tick.POST(tickRequest(SECRET))).status).toBe(401)
  })

  it("marks an expired hold missed, with nobody watching; the customer's page then shows it", async () => {
    const { repos } = await freshApp()
    const called = (await (await callNext.POST(req("POST", "/v1/queues/q-demo-123/call-next", { counterId: "counter-2" }))).json()).ticket
    // Time passes the 120 s hold.
    await repos.tickets.update(called.id, { calledAt: new Date(Date.now() - 10 * 60_000) })

    const res = await tick.POST(tickRequest(SECRET))
    expect(res.status).toBe(200)
    expect((await res.json()).expired).toBeGreaterThanOrEqual(1)
    const record = (await repos.tickets.findById(called.id))!
    expect(record.status).toBe("missed")
    const view = (await (await ticket.GET(req("GET", `/v1/public/tickets/${record.token}`, undefined, null))).json()).ticket
    expect(view.stage).toBe("missed")
  })
})

describe("POST /v1/public/tickets/:token/push", () => {
  const subscription = { endpoint: "https://push.example.com/abc", keys: { p256dh: "p256", auth: "auth" } }

  it("returns 409 when the server has no VAPID keys (alerts are off), and the ticket view says so", async () => {
    await freshApp()
    const t = (await (await join.POST(req("POST", "/v1/public/queues/q-demo-123/tickets", { name: "Asha Push" }, null))).json()).ticket
    expect(t.pushKey).toBeNull()
    const res = await push.POST(req("POST", `/v1/public/tickets/${t.token}/push`, subscription, null))
    expect(res.status).toBe(409)
  })

  it("validates the subscription body", async () => {
    await freshApp()
    const res = await push.POST(req("POST", "/v1/public/tickets/whatever/push", { endpoint: "not a url" }, null))
    expect(res.status).toBe(400)
  })
})
