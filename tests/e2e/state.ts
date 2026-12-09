import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { type Browser, expect, type Page } from "@playwright/test"
import { accounts, type Account } from "../support/accounts"
import { e2ePassword } from "../support/env"

export const STATE_FILE = fileURLToPath(new URL("../.e2e-state.json", import.meta.url))

interface QueueRef {
  id: string
  slug: string
}
export interface E2EState {
  a: { businessId: string; serve: QueueRef; leave: QueueRef; missed: QueueRef; missedCounter: string; queueIds: string[]; counterIds: string[] }
  b: { businessId: string }
}

export const state = (): E2EState => JSON.parse(readFileSync(STATE_FILE, "utf8"))

/** A customer's phone: its own browser context, so nothing is shared with staff. */
export async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  return context.newPage()
}

/**
 * The page re-fetches when the device comes back online. Realtime signals come from Supabase's
 * database, which the local test database isn't, so this stands in for the signal.
 */
export const nudge = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("online")))

/** Waits for a heading on a live page, nudging it to re-fetch while it waits. */
export async function expectHeading(page: Page, name: string | RegExp) {
  await expect(async () => {
    await nudge(page)
    await expect(page.getByRole("heading", { name })).toBeVisible({ timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
}

/** Joins a queue from its join page; returns the ticket page's token. */
export async function joinQueue(page: Page, slug: string, name: string): Promise<string> {
  await page.goto(`/queue/${slug}`)
  await page.getByPlaceholder("e.g. Aarav Kapoor").fill(name)
  await page.getByRole("button", { name: "Get my ticket" }).click()
  await page.waitForURL(/\/ticket\//)
  return page.url().split("/ticket/")[1]!.split(/[?#]/)[0]!
}

/** Signs in through the login page, as a person would. */
export async function logIn(page: Page, who: Account) {
  await page.goto("/login")
  await page.getByLabel("Email").fill(accounts[who].email)
  await page.getByPlaceholder("Enter your password").fill(e2ePassword())
  await page.getByRole("button", { name: "Log in", exact: true }).click()
  await page.waitForURL(/\/dashboard|\/counter/)
}
