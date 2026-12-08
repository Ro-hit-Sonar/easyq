import { defineConfig } from "vitest/config"

// Two projects: `unit` always runs; `db` runs core's service tests, the seed test and the
// repository tests against Postgres, and only when TEST_DATABASE_URL is set (local or CI).
const withDatabase = Boolean(process.env.TEST_DATABASE_URL)

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["test/**/*.test.ts"], exclude: ["test/db/**"] } },
      ...(withDatabase
        ? [
            {
              test: {
                name: "db",
                include: ["../core/test/**/*.test.ts", "test/seed.test.ts", "test/db/**/*.test.ts"],
                setupFiles: ["test/db/setup.ts"],
                globalSetup: ["test/db/global-setup.ts"],
                // One database: files run one after another.
                fileParallelism: false,
                testTimeout: 20_000,
              },
            },
          ]
        : []),
    ],
  },
})
