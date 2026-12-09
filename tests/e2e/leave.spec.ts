import { test } from "@playwright/test"
import { expectHeading, joinQueue, phone, state } from "./state"

test("a customer leaves the queue", async ({ browser }) => {
  const { a } = state()
  const customer = await phone(browser)
  await joinQueue(customer, a.leave.slug, "Kabir Shah")
  await expectHeading(customer, "Almost your turn")

  await customer.getByRole("button", { name: "Leave queue" }).click()
  await customer.getByRole("alertdialog").getByRole("button", { name: "Leave queue" }).click()
  await expectHeading(customer, "This ticket has ended")
  await customer.context().close()
})
