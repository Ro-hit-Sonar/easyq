// `pnpm db:seed`: puts the demo business into the database DATABASE_URL points at.
// Safe to run again: the seed does nothing once the demo business exists.
import { existsSync } from "node:fs"
import { createServices, createConsoleLogger } from "@easyq/core"
import { createPrismaClient } from "../src/prisma/client"
import { createPrismaRepositories } from "../src/prisma/repositories"
import { DEMO_BUSINESS_ID, seedDemo } from "./demo"

for (const file of ["../../apps/web/.env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file)
}

const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL
if (!url) throw new Error("Set DATABASE_URL (or DIRECT_URL) before seeding")

const db = createPrismaClient(url, { maxConnections: 1 })
const repos = createPrismaRepositories(db)
const logger = createConsoleLogger("warn", { app: "seed" })
try {
  const existed = (await repos.businesses.findById(DEMO_BUSINESS_ID)) !== null
  await seedDemo(repos, createServices(repos, { logger }))
  console.log(existed ? "Demo business already seeded; nothing to do." : "Seeded the demo business.")
} finally {
  await db.$disconnect()
}
