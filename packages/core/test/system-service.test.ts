import { describe, expect, it } from "vitest"
import { HealthResponse } from "@easyq/contracts"
import { setup } from "./helpers"

describe("SystemService", () => {
  it("health matches the contract", async () => {
    const { services } = await setup()
    const health = await services.system.health()
    expect(HealthResponse.parse(health)).toEqual({ status: "ok", time: "2026-12-08T04:30:00.000Z" })
  })
})
