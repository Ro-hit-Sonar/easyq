import { writeFileSync } from "node:fs"
import { tokenFor } from "../support/accounts"
import { ok } from "../support/api"
import { remoteApi } from "../support/env"
import { STATE_FILE, type E2EState } from "./state"

/**
 * Owner A's clinic has one service per spec, so specs never share a line. Owner B has their own
 * business. Built through the API on the fresh database the web server started with.
 */
export default async function globalSetup() {
  if (process.env.SCREENSHOTS) return
  if (remoteApi) throw new Error("The e2e specs write data: run them on the local server (unset API_URL)")
  const [ownerA, ownerB] = await Promise.all([tokenFor("ownerA"), tokenFor("ownerB")])

  const a = await ok("onboarding", {
    token: ownerA,
    body: {
      businessName: "E2E Clinic A",
      kind: "clinic",
      queues: [{ name: "Consultation" }, { name: "Pharmacy" }, { name: "Lab" }],
      counters: [
        { name: "Counter 1", queues: [0] },
        { name: "Counter 2", queues: [2] },
      ],
      invites: [],
    },
  })
  // The shortest hold the contract allows, so the missed spec only waits half a minute.
  await ok("updateSettings", { token: ownerA, body: { holdTimeSeconds: 30, pushAlerts: false } })
  const b = await ok("onboarding", {
    token: ownerB,
    body: { businessName: "E2E Clinic B", kind: "clinic", queues: [{ name: "Front desk" }], counters: [], invites: [] },
  })

  const [serve, leave, missed] = a.queues
  const state: E2EState = {
    a: {
      businessId: a.business.id,
      serve: { id: serve!.id, slug: serve!.slug },
      leave: { id: leave!.id, slug: leave!.slug },
      missed: { id: missed!.id, slug: missed!.slug },
      missedCounter: a.counters[1]!.id,
      queueIds: a.queues.map((q) => q.id),
      counterIds: a.counters.map((c) => c.id),
    },
    b: { businessId: b.business.id },
  }
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2))
}
