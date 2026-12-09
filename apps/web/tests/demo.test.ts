import { afterEach, describe, expect, it } from "vitest"
import { freshDemoApp, req } from "./auth"
import * as demoSession from "@/app/api/v1/public/demo/session/route"
import * as me from "@/app/api/v1/me/route"
import * as queueById from "@/app/api/v1/queues/[id]/route"
import * as settings from "@/app/api/v1/business/settings/route"
import * as staffList from "@/app/api/v1/staff/route"
import * as tick from "@/app/api/v1/internal/jobs/tick/route"
import * as venue from "@/app/api/v1/public/venues/[slug]/route"

describe("the demo over HTTP", () => {
  afterEach(() => {
    delete process.env.JOB_SECRET
  })

  it("hands out a demo session from the server, and 501 when it isn't configured", async () => {
    await freshDemoApp({ signIn: async (role) => (role === "owner" ? { accessToken: "a", refreshToken: "r" } : null) })
    const ok = await demoSession.POST(req("POST", "/v1/public/demo/session", { role: "owner" }, null))
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ session: { accessToken: "a", refreshToken: "r" } })
    expect((await demoSession.POST(req("POST", "/v1/public/demo/session", { role: "staff" }, null))).status).toBe(501)
    expect((await demoSession.POST(req("POST", "/v1/public/demo/session", { role: "admin" }, null))).status).toBe(400)
  })

  it("lands the demo owner in a ready business: /me says demo, and the venue is busy", async () => {
    await freshDemoApp()
    const body = await (await me.GET(req("GET", "/v1/me", undefined, "clinicOwner"))).json()
    expect(body.membership).toMatchObject({ businessId: "city-clinic", businessName: "City Clinic", role: "owner", isDemo: true })
    const v = (await (await venue.GET(req("GET", "/v1/public/venues/city-clinic", undefined, null))).json()).venue
    expect(v.queues.map((q: { name: string }) => q.name)).toEqual(["General consultation", "Lab tests", "Pharmacy"])
    expect(v.waitingCount).toBeGreaterThanOrEqual(8)
  })

  it("refuses destructive actions with 403 DEMO_LOCKED but allows settings", async () => {
    await freshDemoApp()
    const del = await queueById.DELETE(req("DELETE", "/v1/queues/cc-lab", undefined, "clinicOwner"))
    expect(del.status).toBe(403)
    expect((await del.json()).error.code).toBe("DEMO_LOCKED")
    const invite = await staffList.POST(req("POST", "/v1/staff", { name: "Real Person", email: "real@person.in", role: "staff" }, "clinicOwner"))
    expect(invite.status).toBe(403)
    expect((await settings.PATCH(req("PATCH", "/v1/business/settings", { holdTimeSeconds: 300 }, "clinicOwner"))).status).toBe(200)
  })

  it("moves the demo on every minute tick", async () => {
    await freshDemoApp()
    process.env.JOB_SECRET = "s"
    const request = req("POST", "/v1/internal/jobs/tick", undefined, null)
    request.headers.set("x-job-secret", "s")
    const res = await tick.POST(request)
    expect(res.status).toBe(200)
    expect((await res.json()).demo).toEqual(expect.objectContaining({ joined: expect.any(Number), called: expect.any(Number) }))
  })
})
