import { describe, expect, it } from "vitest"
import { createServices, type Repositories, silentLogger } from "@easyq/core"
import { createInMemoryRepositories, DEMO_BUSINESS_ID, DEMO_TICKET_TOKENS, seedDemo } from "../src"

// In the db test project a factory on globalThis gives emptied Postgres repositories instead.
const freshRepos = async (): Promise<Repositories> =>
  (globalThis as { __easyqTestRepos?: () => Promise<Repositories> }).__easyqTestRepos?.() ?? createInMemoryRepositories()

describe("seedDemo", () => {
  it("creates the demo queues once, reachable by their old ids as slugs", async () => {
    const repos = await freshRepos()
    const services = createServices(repos, { logger: silentLogger })
    await seedDemo(repos, services)
    await seedDemo(repos, services)

    const actor = { userId: "x", businessId: DEMO_BUSINESS_ID, role: "owner" as const }
    const queues = await services.queues.list(actor)
    expect(queues.map((q) => [q.slug, q.tickets.length])).toEqual([
      ["demo-queue-123", 3],
      ["demo-queue-456", 2],
      ["demo-lab-tests", 4],
    ])
    expect((await services.queues.getPublic("demo-queue-123")).waitingCount).toBe(3)
  })

  it("has a ticket for each after-the-call screen and a venue page", async () => {
    const repos = await freshRepos()
    const services = createServices(repos, { logger: silentLogger })
    await seedDemo(repos, services)
    const stage = async (token: string) => (await services.tickets.getByToken(token)).stage
    expect(await stage(DEMO_TICKET_TOKENS.served)).toBe("served")
    expect(await stage(DEMO_TICKET_TOKENS.missed)).toBe("missed")
    expect(await stage(DEMO_TICKET_TOKENS.checkedIn)).toBe("checked_in")
    expect(await stage(DEMO_TICKET_TOKENS.yourTurn)).toBe("your_turn")
    expect((await services.queues.getVenue("easyq-demo")).queues).toHaveLength(3)
    expect((await services.tickets.getByToken(DEMO_TICKET_TOKENS.yourTurn)).counterName).toBe("Counter 3")
  })

  it("has three counters staff can pick", async () => {
    const repos = await freshRepos()
    const services = createServices(repos, { logger: silentLogger })
    await seedDemo(repos, services)
    const actor = { userId: "x", businessId: DEMO_BUSINESS_ID, role: "staff" as const }
    expect((await services.counters.list(actor)).map((c) => c.name)).toEqual(["Counter 1", "Counter 2", "Counter 3"])
  })
})
