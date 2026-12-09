// `pnpm db:seed:demo`: replaces the demo with City Clinic and two months of history, in the
// database DIRECT_URL (or DATABASE_URL) points at. Safe to run again: it starts over each time.
//
// With NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY + DEMO_OWNER_PASSWORD +
// DEMO_STAFF_PASSWORD it also creates (or finds) the two demo logins and links them.
import { existsSync } from "node:fs"
import { DEMO_LOGIN_EMAILS, ensurePasswordUser } from "@easyq/auth"
import { createPrismaClient } from "../src/prisma/client"
import { buildDemoHistory, DEMO_BUSINESS_ID, type DemoLogins } from "./demo"

for (const file of ["../../apps/web/.env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file)
}
const env = process.env
const url = env.DIRECT_URL ?? env.DATABASE_URL
if (!url) throw new Error("Set DIRECT_URL (or DATABASE_URL) before seeding")

const DAYS = 60
const CHUNK = 2000
const chunks = <T>(rows: T[]) => Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, i) => rows.slice(i * CHUNK, (i + 1) * CHUNK))

async function demoLogins(): Promise<DemoLogins> {
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !publishableKey || !env.DEMO_OWNER_PASSWORD || !env.DEMO_STAFF_PASSWORD) {
    console.log("No Supabase URL/key or demo passwords: seeding without demo logins.")
    return { ownerUserId: null, staffUserId: null }
  }
  const options = { supabaseUrl, publishableKey }
  const ownerUserId = await ensurePasswordUser(options, {
    email: env.DEMO_OWNER_EMAIL ?? DEMO_LOGIN_EMAILS.owner,
    password: env.DEMO_OWNER_PASSWORD,
    name: "Dr. Neha Arora",
  })
  const staffUserId = await ensurePasswordUser(options, {
    email: env.DEMO_STAFF_EMAIL ?? DEMO_LOGIN_EMAILS.staff,
    password: env.DEMO_STAFF_PASSWORD,
    name: "Priya Rao",
  })
  return { ownerUserId, staffUserId }
}

const started = Date.now()
const logins = await demoLogins()
const history = await buildDemoHistory({ now: new Date(), days: DAYS, logins })
const { business, queues, counters, staff } = history.structure
console.log(`Built ${history.tickets.length} tickets and ${history.feedback.length} ratings in ${((Date.now() - started) / 1000).toFixed(1)} s`)

const db = createPrismaClient(url, { maxConnections: 1 })
try {
  await db.$transaction(
    async (tx) => {
      const userIds = [logins.ownerUserId, logins.staffUserId].filter((id): id is string => id !== null)
      // One business per account: the demo logins can't stay on another team.
      if (userIds.length) await tx.staff.deleteMany({ where: { userId: { in: userIds } } })
      // Every demo (and the old easyQ Demo from earlier sessions) goes, with all its rows.
      const old = await tx.business.findMany({ where: { OR: [{ isDemo: true }, { id: DEMO_BUSINESS_ID }] }, select: { id: true } })
      await tx.demoBaseline.deleteMany({ where: { businessId: { in: [...old.map((b) => b.id), DEMO_BUSINESS_ID] } } })
      await tx.business.deleteMany({ where: { id: { in: old.map((b) => b.id) } } })

      const { settings, ...fields } = business
      await tx.business.create({ data: { ...fields, settings: { create: settings } } })
      await tx.queue.createMany({ data: queues })
      await tx.counter.createMany({ data: counters.map(({ queueIds: _, ...c }) => c) })
      await tx.counterQueue.createMany({ data: counters.flatMap((c) => c.queueIds.map((queueId, position) => ({ counterId: c.id, queueId, position }))) })
      await tx.staff.createMany({ data: staff })

      // History goes in without the per-row triggers: no ticket_events rows and no 11,000
      // realtime broadcasts. The lock lasts only as long as this transaction.
      await tx.$executeRawUnsafe("ALTER TABLE tickets DISABLE TRIGGER USER")
      for (const rows of chunks(history.tickets)) {
        await tx.ticket.createMany({ data: rows.map((t) => ({ ...t, serviceDay: new Date(`${t.serviceDay}T00:00:00.000Z`) })) })
      }
      await tx.$executeRawUnsafe("ALTER TABLE tickets ENABLE TRIGGER USER")
      for (const rows of chunks(history.feedback)) await tx.feedback.createMany({ data: rows })

      await tx.$executeRaw`
        INSERT INTO queue_day_counters (queue_id, service_day, last_number)
        SELECT queue_id, service_day, max(number) FROM tickets WHERE business_id = ${DEMO_BUSINESS_ID} GROUP BY queue_id, service_day
        ON CONFLICT (queue_id, service_day) DO UPDATE SET last_number = GREATEST(queue_day_counters.last_number, EXCLUDED.last_number)`
      await tx.$executeRaw`SELECT easyq.save_demo_baseline(${DEMO_BUSINESS_ID})`
      await tx.$executeRaw`SELECT easyq.refresh_daily_stats(${DAYS + 1})`
    },
    { timeout: 600_000, maxWait: 30_000 },
  )
  console.log(`Seeded City Clinic in ${((Date.now() - started) / 1000).toFixed(1)} s.${logins.ownerUserId ? " Demo logins linked." : ""}`)
} finally {
  await db.$disconnect()
}
