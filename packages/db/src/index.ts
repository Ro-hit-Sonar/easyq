// In-memory repositories live in @easyq/core (they double as test fakes).
// Session 5 adds the Prisma repositories here, implementing the same interfaces.
export { createInMemoryRepositories } from "@easyq/core"
export { seedInMemoryDemo, DEMO_BUSINESS_ID, DEMO_OWNER_ID, DEMO_TICKET_TOKENS, DEMO_COUNTERS, DEMO_DISPLAY_KEY } from "./seed-memory"
