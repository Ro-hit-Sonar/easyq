import { describe, expect, it } from "vitest"
import { createServices, silentLogger } from "@easyq/core"
import { createInMemoryRepositories, DEMO_BUSINESS_ID, seedInMemoryDemo } from "../src"

describe("seedInMemoryDemo", () => {
  it("creates the demo queues once, reachable by their old ids as slugs", async () => {
    const repos = createInMemoryRepositories()
    const services = createServices(repos, { logger: silentLogger })
    await seedInMemoryDemo(repos, services)
    await seedInMemoryDemo(repos, services)

    const actor = { userId: "x", businessId: DEMO_BUSINESS_ID, role: "owner" as const }
    const queues = await services.queues.list(actor)
    expect(queues.map((q) => [q.slug, q.tickets.length])).toEqual([
      ["demo-queue-123", 3],
      ["demo-queue-456", 2],
    ])
    expect((await services.queues.getPublic("demo-queue-123")).waitingCount).toBe(3)
  })
})
