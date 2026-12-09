import { expect, test } from "@playwright/test"
import { tokenFor } from "../support/accounts"
import { fails } from "../support/api"
import { logIn, state } from "./state"

test("owner B sees only their own business and is refused owner A's", async ({ page }) => {
  const { a } = state()
  await logIn(page, "ownerB")
  await page.goto("/dashboard")
  await expect(page.getByText("Front desk").first()).toBeVisible()
  await expect(page.getByText("Consultation")).toHaveCount(0)

  // Owner A's TV display without its key.
  await page.goto(`/display/${a.businessId}?key=guess`)
  await expect(page.getByText(/out of date/i)).toBeVisible()

  // With owner B's own token, every one of owner A's queues and counters is refused.
  const token = await tokenFor("ownerB")
  for (const id of a.queueIds) {
    await fails("updateQueue", "FORBIDDEN", { token, params: { id }, body: { isOpen: false } })
    await fails("callNext", "FORBIDDEN", { token, params: { id }, body: {} })
  }
  for (const id of a.counterIds) await fails("updateCounter", "FORBIDDEN", { token, params: { id }, body: { isPaused: true } })
})
