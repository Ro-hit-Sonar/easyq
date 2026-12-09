import { describe, expect, it } from "vitest"
import { HealthResponse } from "@easyq/contracts"
import { setup } from "./helpers"

describe("SystemService", () => {
  it("health matches the contract", async () => {
    const { services } = await setup()
    const health = await services.system.health()
    expect(HealthResponse.parse(health)).toEqual({ status: "ok", database: "ok", time: "2026-12-08T04:30:00.000Z" })
  })

  it("health fails when the database can't be reached", async () => {
    const { services, repos } = await setup()
    repos.system.ping = async () => {
      throw new Error("connection refused")
    }
    await expect(services.system.health()).rejects.toThrow("connection refused")
  })
})
