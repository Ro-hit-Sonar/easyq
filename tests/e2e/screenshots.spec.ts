import { mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { call } from "../support/api"
import { phone } from "./state"

/**
 * README screenshots, taken from the live demo without changing anything:
 * SCREENSHOTS=1 API_URL=https://easyq.rohittech.in/api pnpm --filter @easyq/tests e2e --grep @screenshots
 */
const OUT = fileURLToPath(new URL("../../docs/screenshots/", import.meta.url))
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}${name}.png` })

test.use({ viewport: { width: 1440, height: 900 } })

test("README screenshots @screenshots", async ({ browser, page }) => {
  test.skip(!process.env.API_URL, "Runs against the deployed demo (set API_URL)")
  mkdirSync(OUT, { recursive: true })

  await page.goto("/")
  await page.waitForLoadState("networkidle")
  await shot(page, "home")

  // Owner dashboard: "Try the demo" lands on the overview.
  await page.getByRole("button", { name: "Try the demo" }).first().click()
  await page.waitForURL(/\/dashboard\/overview/)
  await expect(page.getByText(/served/i).first()).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(1_500) // charts animate in
  await shot(page, "overview")
  await page.goto("/dashboard")
  await page.waitForLoadState("networkidle")
  await shot(page, "queues")

  // The TV display, through the owner's display key.
  const { json } = await call("demoSession", { body: { role: "owner" } })
  const token = (json as { session: { accessToken: string } }).session.accessToken
  const business = (await call("getBusiness", { token })).json as { business: { id: string }; displayKey: string }
  await page.goto(`/display/${business.business.id}?key=${business.displayKey}`)
  await page.waitForLoadState("networkidle")
  await shot(page, "display")

  // The counter screen, as demo staff.
  const staff = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await staff.goto("/login")
  await staff.getByRole("button", { name: /Demo staff/ }).click()
  await staff.waitForURL(/\/counter/)
  await staff.waitForLoadState("networkidle")
  await shot(staff, "counter")

  // A customer's phone: the venue page and the join form.
  const customer = await phone(browser)
  await customer.goto("/v/city-clinic")
  await customer.waitForLoadState("networkidle")
  await shot(customer, "venue")
  await customer.getByText("Join the queue", { exact: true }).click()
  await expect(customer.getByRole("heading", { name: "Join the queue" })).toBeVisible()
  await shot(customer, "join")
})
