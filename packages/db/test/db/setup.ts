import { afterAll } from "vitest"
import type { Repositories } from "@easyq/core"
import { createPrismaClient } from "../../src/prisma/client"
import { createPrismaRepositories } from "../../src/prisma/repositories"

// Runs before each test file in the db project. Every `setup()` in core's helpers (and the seed
// test) then gets Postgres repositories over freshly emptied tables instead of in-memory fakes.
export const testDb = createPrismaClient(process.env.TEST_DATABASE_URL!)

export async function emptyTables() {
  await testDb.$executeRawUnsafe(
    `TRUNCATE businesses, settings, queues, counters, counter_queues, staff, tickets, queue_day_counters,
       ticket_events, feedback, contacts, push_subscriptions, daily_stats, demo_baselines RESTART IDENTITY CASCADE`,
  )
}

;(globalThis as { __easyqTestRepos?: () => Promise<Repositories> }).__easyqTestRepos = async () => {
  await emptyTables()
  return createPrismaRepositories(testDb)
}

afterAll(() => testDb.$disconnect())
