import { DEFAULT_SETTINGS } from "../src/defaults"
import { createInMemoryRepositories } from "../src/memory/repositories"
import { silentLogger } from "../src/logger"
import type { Actor } from "../src/actor"
import type { Clock, IdGenerator, Repositories } from "../src/ports"
import { createServices } from "../src/services"

export class FakeClock implements Clock {
  constructor(private current = new Date("2026-12-08T04:30:00.000Z")) {}
  now() {
    return new Date(this.current)
  }
  advance(minutes: number) {
    this.current = new Date(this.current.getTime() + minutes * 60_000)
  }
  set(iso: string) {
    this.current = new Date(iso)
  }
}

export function sequentialIds(): IdGenerator {
  let n = 0
  return {
    id: () => `id-${++n}`,
    token: () => `tok-${++n}`,
    shortCode: () => `c${++n}`,
  }
}

export const owner: Actor = { userId: "u-owner", businessId: "biz-1", role: "owner" }
export const staff: Actor = { userId: "u-staff", businessId: "biz-1", role: "staff" }
export const otherOwner: Actor = { userId: "u-other", businessId: "biz-2", role: "owner" }

/**
 * packages/db registers a factory here to run these same service tests against Postgres
 * (fresh, emptied tables per test). Without it the tests use the in-memory fakes.
 */
const testRepos = (globalThis as { __easyqTestRepos?: () => Promise<Repositories> }).__easyqTestRepos

export async function setup() {
  const repos = testRepos ? await testRepos() : createInMemoryRepositories()
  const clock = new FakeClock()
  const services = createServices(repos, { clock, ids: sequentialIds(), logger: silentLogger })
  for (const id of ["biz-1", "biz-2"]) {
    await repos.businesses.create({
      id,
      name: `Business ${id}`,
      slug: id,
      timezone: "Asia/Kolkata",
      kind: "clinic",
      address: "",
      isDemo: false,
      displayKey: `key-${id}`,
      settings: { ...DEFAULT_SETTINGS },
      createdAt: clock.now(),
    })
  }
  return { repos, clock, services }
}
