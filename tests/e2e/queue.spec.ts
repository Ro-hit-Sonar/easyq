import { expect, test } from "@playwright/test"
import { expectHeading, joinQueue, logIn, phone, state } from "./state"

test("join, get called at the counter, get served", async ({ browser, page }) => {
  const { a } = state()
  const customer = await phone(browser)
  await joinQueue(customer, a.serve.slug, "Riya Sen")
  await expectHeading(customer, "Almost your turn")
  await expect(customer.getByText("A-01").first()).toBeVisible()

  // Staff: log in, open the counter, call the next person.
  await logIn(page, "ownerA")
  await page.goto("/counter")
  await page.getByRole("button", { name: "Call next · A-01" }).click()
  await expect(page.getByText("Riya Sen")).toBeVisible()

  // The customer's page turns into "your turn" with the counter's name.
  await expectHeading(customer, "It’s your turn")
  await expect(customer.getByText("Counter 1").first()).toBeVisible()

  // Served: the customer is asked for feedback.
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await expectHeading(customer, "How was your wait?")
  await customer.context().close()
})
