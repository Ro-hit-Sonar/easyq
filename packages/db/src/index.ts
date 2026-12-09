// In-memory repositories live in @easyq/core (they double as test fakes).
// The Prisma repositories implement the same interfaces against Postgres (Supabase in production).
export { createInMemoryRepositories } from "@easyq/core"
export { createPrismaClient, type PrismaClient } from "./prisma/client"
export { createPrismaRepositories } from "./prisma/repositories"
export {
  seedFixture,
  FIXTURE_BUSINESS_ID,
  FIXTURE_OWNER_ID,
  FIXTURE_TICKET_TOKENS,
  FIXTURE_COUNTERS,
  FIXTURE_DISPLAY_KEY,
} from "../seed/fixture"
export {
  seedDemo,
  buildDemoHistory,
  demoStructure,
  DEMO_BUSINESS_ID,
  DEMO_SLUG,
  DEMO_DISPLAY_KEY,
  DEMO_QUEUES,
  DEMO_COUNTERS,
} from "../seed/demo"
