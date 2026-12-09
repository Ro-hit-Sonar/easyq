import type { AuthVerifier, DemoSignIn, Identity } from "@easyq/core"
import { configureForTests } from "@/lib/server/services"

/** Test accounts: the bearer token `token-<key>` signs in as that identity. */
export const people = {
  demoOwner: { userId: "user-demo-owner", email: "neha@easyq-demo.in", name: "Neha Arora" },
  ownerB: { userId: "user-owner-b", email: "bea@otherclinic.in", name: "Bea Owner" },
  newcomer: { userId: "user-newcomer", email: "new@person.in", name: "New Person" },
  staffA: { userId: "user-staff-a", email: "vikram@easyq-demo.in", name: "Vikram Gill" },
  /** The City Clinic demo owner login. */
  clinicOwner: { userId: "user-clinic-owner", email: "owner@demo.easyq.app", name: "Dr. Neha Arora" },
} satisfies Record<string, Identity>
export type Person = keyof typeof people

export const tokenFor = (who: Person) => `token-${who}`

const fakeVerifier: AuthVerifier = {
  verify: async (token) => {
    const key = token.startsWith("token-") ? (token.slice("token-".length) as Person) : null
    return key && key in people ? people[key] : null
  },
}

/** A fresh in-memory app whose fixture owner is the `demoOwner` account. */
export async function freshApp() {
  const app = await configureForTests(fakeVerifier)
  await app.repos.staff.update("demo-owner", { userId: people.demoOwner.userId })
  return app
}

/** A fresh app that also holds City Clinic (a day of history), owned by the `clinicOwner` account. */
export async function freshDemoApp(demoSignIn?: DemoSignIn) {
  const app = await configureForTests(fakeVerifier, { demo: true, demoSignIn })
  await app.repos.staff.update("cc-owner", { userId: people.clinicOwner.userId })
  return app
}

/** A request to the API; signed in as `as` unless it is null. */
export function req(method: string, path: string, body?: unknown, as: Person | null = "demoOwner", authorization?: string) {
  const headers: Record<string, string> = { "x-forwarded-for": `test-${Math.random()}` }
  if (as) headers.authorization = `Bearer ${tokenFor(as)}`
  if (authorization !== undefined) headers.authorization = authorization
  return new Request(`http://localhost/api${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers,
  })
}
