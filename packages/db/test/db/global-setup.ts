import { execFileSync } from "node:child_process"

/** Applies every migration to the test database once before the db test project runs. */
export default function setup() {
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DIRECT_URL: process.env.TEST_DATABASE_URL },
    stdio: "inherit",
  })
}
