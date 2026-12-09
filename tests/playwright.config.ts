import { defineConfig, devices } from "@playwright/test"
import { BASE_URL, LOCAL_PORT, remoteApi } from "./support/env"

/**
 * End-to-end: a customer's phone and a member of staff, in two browsers, on the production build.
 * Starts its own server on a fresh local database (support/serve.ts) unless API_URL is set.
 */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // README screenshots only when asked for (SCREENSHOTS=1), and then nothing else.
  grep: process.env.SCREENSHOTS ? /@screenshots/ : undefined,
  grepInvert: process.env.SCREENSHOTS ? undefined : /@screenshots/,
  use: { baseURL: BASE_URL, trace: "retain-on-failure", ...devices["Desktop Chrome"] },
  webServer: remoteApi
    ? undefined
    : {
        command: "pnpm exec tsx support/serve.ts",
        url: `http://localhost:${LOCAL_PORT}/api/v1/health`,
        timeout: 180_000,
        reuseExistingServer: false,
        stdout: "ignore",
        stderr: "pipe",
      },
})
