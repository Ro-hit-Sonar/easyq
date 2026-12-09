import { describe, expect, it } from "vitest"
import { createServices, DEFAULT_SETTINGS, randomIds, silentLogger } from "@easyq/core"
import { createPrismaRepositories } from "../../src/prisma/repositories"
import { DEMO_BUSINESS_ID, seedDemo } from "../../seed/demo"
import { emptyTables, testDb } from "./setup"

const sql = async <T>(query: TemplateStringsArray, ...values: unknown[]) => testDb.$queryRaw<T[]>(query, ...values)
const demoOwner = { userId: "u-demo", businessId: DEMO_BUSINESS_ID, role: "owner" as const }

describe("the nightly demo reset (easyq.reset_demo via easyq.nightly)", () => {
  it("puts back everything a visitor changed, drops history past two months, and leaves others alone", { timeout: 60_000 }, async () => {
    await emptyTables()
    const repos = createPrismaRepositories(testDb)
    await seedDemo(repos, { days: 1 })
    await testDb.$executeRaw`SELECT easyq.save_demo_baseline(${DEMO_BUSINESS_ID})`
    await repos.businesses.create({
      id: "real-1", name: "Real Clinic", slug: "real", kind: "clinic", address: "", timezone: "Asia/Kolkata",
      isDemo: false, displayKey: "real-key", settings: { ...DEFAULT_SETTINGS, holdTimeSeconds: 600 }, createdAt: new Date(),
    })

    // A visitor plays: settings, a renamed and closed service, a new service and counter, paused counters, a moved team member.
    const services = createServices(repos, { logger: silentLogger, ids: randomIds })
    await services.business.updateSettings(demoOwner, { holdTimeSeconds: 900, welcomeMessage: "hacked" })
    await services.queues.update(demoOwner, "cc-lab", { name: "Renamed", isOpen: false })
    const extra = await services.queues.create(demoOwner, { name: "Visitor's service" })
    await services.counters.create(demoOwner, { name: "Visitor counter", queueIds: [extra.id] })
    await services.counters.update(demoOwner, "cc-counter-2", { isPaused: true, queueIds: ["cc-pharmacy"] })
    await services.staff.update(demoOwner, "cc-sara", { counterId: null })
    // And a ticket from three months ago.
    const old = (await repos.tickets.listByBusinessDays(DEMO_BUSINESS_ID, "1970-01-01", "9999-12-31"))[0]!
    await testDb.$executeRaw`UPDATE tickets SET service_day = current_date - 90 WHERE id = ${old.id}`

    const { r } = (await sql<{ r: { demosReset: number } }>`SELECT easyq.nightly() AS r`)[0]!
    expect(r.demosReset).toBe(1)

    const business = (await repos.businesses.findById(DEMO_BUSINESS_ID))!
    expect(business.settings.holdTimeSeconds).toBe(DEFAULT_SETTINGS.holdTimeSeconds)
    expect(business.settings.welcomeMessage).toContain("Welcome to City Clinic")
    expect((await repos.queues.listByBusiness(DEMO_BUSINESS_ID)).map((q) => [q.id, q.name, q.isOpen])).toEqual([
      ["cc-consult", "General consultation", true],
      ["cc-lab", "Lab tests", true],
      ["cc-pharmacy", "Pharmacy", true],
    ])
    const counters = await repos.counters.listByBusiness(DEMO_BUSINESS_ID)
    expect(counters.map((c) => c.name)).toEqual(["Counter 1", "Counter 2", "Counter 3", "Counter 4"])
    expect(counters.find((c) => c.id === "cc-counter-2")).toMatchObject({ isPaused: false, queueIds: ["cc-consult"] })
    expect((await repos.staff.findById("cc-sara"))?.counterId).toBe("cc-counter-3")
    expect(await repos.tickets.findById(old.id)).toBeNull()
    expect((await repos.tickets.listByBusinessDays(DEMO_BUSINESS_ID, "1970-01-01", "9999-12-31")).length).toBeGreaterThan(100)
    expect((await repos.businesses.findById("real-1"))?.settings.holdTimeSeconds).toBe(600)
  })
})
