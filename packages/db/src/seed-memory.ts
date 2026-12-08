import { DEFAULT_SETTINGS, type Repositories, type Services } from "@easyq/core"

export const DEMO_BUSINESS_ID = "demo-business"
export const DEMO_OWNER_ID = "demo-owner"

const DEMO_QUEUES = [
  { id: "q-demo-123", slug: "demo-queue-123", name: "Customer Service", prefix: "A", people: ["Alice Johnson", "Bob Smith", "Carol Davis"] },
  { id: "q-demo-456", slug: "demo-queue-456", name: "Appointments", prefix: "B", people: ["David Wilson", "Emma Brown"] },
] as const

/**
 * Seeds the in-memory store with the demo business and its two queues.
 * Customers join through TicketService so the seed obeys the same rules as real use.
 * The slugs keep the old `demo-queue-123` / `demo-queue-456` links and QR codes working.
 */
export async function seedInMemoryDemo(repos: Repositories, services: Services, now = new Date()): Promise<void> {
  if (await repos.businesses.findById(DEMO_BUSINESS_ID)) return

  await repos.businesses.create({
    id: DEMO_BUSINESS_ID,
    name: "easyQ Demo",
    slug: "easyq-demo",
    timezone: "Asia/Kolkata",
    isDemo: true,
    settings: { ...DEFAULT_SETTINGS },
    createdAt: now,
  })

  for (const q of DEMO_QUEUES) {
    await repos.queues.create({
      id: q.id,
      businessId: DEMO_BUSINESS_ID,
      slug: q.slug,
      name: q.name,
      prefix: q.prefix,
      isOpen: true,
      maxSize: null,
      createdAt: now,
    })
    for (const name of q.people) await services.tickets.join(q.id, { name })
  }
}
