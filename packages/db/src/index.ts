// In-memory repositories live in @easyq/core (they double as test fakes).
// The Prisma repositories implement the same interfaces against Postgres (Supabase in production).
export { createInMemoryRepositories } from "@easyq/core"
export { createPrismaClient, type PrismaClient } from "./prisma/client"
export { createPrismaRepositories } from "./prisma/repositories"
export { seedDemo, DEMO_BUSINESS_ID, DEMO_OWNER_ID, DEMO_TICKET_TOKENS, DEMO_COUNTERS, DEMO_DISPLAY_KEY } from "../seed/demo"
