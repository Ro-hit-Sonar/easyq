import { expect, test } from "@playwright/test"
import { tokenFor } from "../support/accounts"
import { ok } from "../support/api"
import { JOB_SECRET } from "../support/env"
import { expectHeading, joinQueue, phone, state } from "./state"

test("the hold runs out, the minute job marks the ticket missed, the customer rejoins", async ({ browser }) => {
  const { a } = state()
  const customer = await phone(browser)
  const token = await joinQueue(customer, a.missed.slug, "Meera Iyer")

  await ok("callNext", { token: await tokenFor("ownerA"), params: { id: a.missed.id }, body: { counterId: a.missedCounter } })
  await expectHeading(customer, "It’s your turn")

  // The hold time is 30 s. The customer never checks in; then the minute job runs.
  await customer.waitForTimeout(31_000)
  const tick = await ok("jobTick", { headers: { "x-job-secret": JOB_SECRET! } })
  expect(tick.expired).toBeGreaterThanOrEqual(1)
  await expectHeading(customer, "You missed your turn")

  await customer.getByRole("button", { name: "Rejoin the queue" }).click()
  await customer.waitForURL((url) => !url.pathname.endsWith(token))
  await expectHeading(customer, "Almost your turn")
  await customer.context().close()
})
