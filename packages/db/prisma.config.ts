import { existsSync } from "node:fs"
import { defineConfig } from "prisma/config"

// Connection strings live in apps/web/.env.local (gitignored); CI and shells may set them directly.
for (const file of ["../../apps/web/.env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file)
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx seed/run.ts",
  },
  // Migrations use the direct (session) connection; the app uses the pooled DATABASE_URL.
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
})
