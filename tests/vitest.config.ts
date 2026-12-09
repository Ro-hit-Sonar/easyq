import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    projects: [
      {
        // Every v1 endpoint over HTTP. Writes data, so it runs on a local server unless API_URL is set
        // to a backend whose data may be written (a NestJS staging server, never production).
        test: {
          name: "contract",
          include: ["contract/contract.test.ts"],
          globalSetup: ["support/global-setup.ts"],
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
      {
        // Read-only checks, safe against production: API_URL=https://easyq.rohittech.in/api
        test: { name: "smoke", include: ["contract/smoke.test.ts"], testTimeout: 30_000 },
      },
    ],
  },
})
