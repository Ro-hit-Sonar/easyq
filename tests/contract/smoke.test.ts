import { describe, expect, it } from "vitest"
import { call, fails, ok } from "../support/api"
import { API_URL } from "../support/env"

/**
 * Read-only checks for a deployed backend; they create nothing. Run with
 * API_URL=https://easyq.rohittech.in/api pnpm test:smoke
 */
const venue = process.env.SMOKE_VENUE || "city-clinic"

describe(`smoke: ${API_URL}`, () => {
  it("health reaches the database", async () => {
    expect(await ok("health")).toMatchObject({ status: "ok", database: "ok" })
  })

  it("the demo venue is open with people waiting", async () => {
    const { venue: v } = await ok("getVenue", { params: { slug: venue } })
    expect(v.queues.length).toBeGreaterThan(0)
    const waiting = v.queues.reduce((sum, q) => sum + q.waitingCount, 0)
    expect(waiting, "the demo should always have people waiting").toBeGreaterThan(0)
  })

  it("'Try the demo' mints a session", async () => {
    await ok("demoSession", { body: { role: "owner" } })
  })

  it("signed-in endpoints refuse anonymous callers", async () => {
    await fails("listQueues", "UNAUTHORIZED")
    await fails("me", "UNAUTHORIZED", { authorization: "Bearer forged.token.here" })
  })

  it("the minute job refuses callers without the secret", async () => {
    await fails("jobTick", "UNAUTHORIZED")
  })

  it("unknown API paths are a 404 in the error shape", async () => {
    const { status } = await call("getTicket", { params: { token: "no-such-ticket-token-000" } })
    expect(status).toBe(404)
  })
})
