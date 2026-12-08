import { DEFAULT_SETTINGS, type Repositories, type Services, serviceDay, type TicketRecord } from "@easyq/core"

export const DEMO_BUSINESS_ID = "demo-business"
export const DEMO_OWNER_ID = "demo-owner"
/** The TV display link for the demo: `/display/demo-business?key=demo-display`. */
export const DEMO_DISPLAY_KEY = "demo-display"

const DEMO_QUEUES = [
  { id: "q-demo-123", slug: "demo-queue-123", name: "Customer Service", prefix: "A", serviceMinutes: 6, people: ["Alice Johnson", "Bob Smith", "Carol Davis"] },
  { id: "q-demo-456", slug: "demo-queue-456", name: "Appointments", prefix: "B", serviceMinutes: 10, people: ["David Wilson", "Emma Brown"] },
] as const

/** A third demo service whose tickets sit in each after-the-call state, under fixed tokens. */
const PREVIEW_QUEUE = { id: "q-demo-lab", slug: "demo-lab-tests", name: "Lab tests", prefix: "C", serviceMinutes: 5 } as const

/** Counters staff pick on /counter. Counter 3 is where the preview tickets were called. */
export const DEMO_COUNTERS = [
  { id: "counter-1", name: "Counter 1", queueIds: ["q-demo-123", "q-demo-456"] },
  { id: "counter-2", name: "Counter 2", queueIds: ["q-demo-123"] },
  { id: "counter-3", name: "Counter 3", queueIds: ["q-demo-lab"] },
] as const

/** Vikram's open invite: `/invite/demo-invite-vikram-0001`. */
export const DEMO_INVITE_TOKEN = "demo-invite-vikram-0001"

/** The demo team, shown on the Staff tab. The owner is the demo login. */
const DEMO_STAFF = [
  { id: DEMO_OWNER_ID, name: "Neha Arora", email: "neha@easyq-demo.in", role: "owner", counterId: null, status: "active" },
  { id: "staff-priya", name: "Priya Rao", email: "priya@easyq-demo.in", role: "staff", counterId: "counter-1", status: "active" },
  { id: "staff-arjun", name: "Arjun Mehta", email: "arjun@easyq-demo.in", role: "manager", counterId: "counter-2", status: "active" },
  { id: "staff-sara", name: "Sara Khan", email: "sara@easyq-demo.in", role: "staff", counterId: "counter-3", status: "active" },
  { id: "staff-vikram", name: "Vikram Gill", email: "vikram@easyq-demo.in", role: "staff", counterId: null, status: "invited" },
] as const

/**
 * Open `/ticket/<token>` to see each customer screen without running the counter.
 * Minutes are relative to the seed time.
 */
export const DEMO_TICKET_TOKENS = {
  served: "demo-served",
  missed: "demo-missed",
  checkedIn: "demo-checked-in",
  yourTurn: "demo-your-turn",
} as const

const PREVIEWS: Array<{ token: string; name: string; status: TicketRecord["status"]; joined: number; called: number; checkedIn?: number; ended?: number }> = [
  { token: DEMO_TICKET_TOKENS.served, name: "Farah Khan", status: "served", joined: -30, called: -12, ended: -8 },
  { token: DEMO_TICKET_TOKENS.missed, name: "Gopal Rao", status: "missed", joined: -25, called: -6, ended: -3 },
  { token: DEMO_TICKET_TOKENS.checkedIn, name: "Hina Shah", status: "called", joined: -20, called: -2, checkedIn: -1 },
  { token: DEMO_TICKET_TOKENS.yourTurn, name: "Aarav Kapoor", status: "called", joined: -15, called: 0 },
]

/**
 * Seeds the demo business, its queues, counters, team and preview tickets into any
 * repositories: in-memory when the app runs without a database, Postgres via `pnpm db:seed`.
 * Runs once: it does nothing when the demo business already exists.
 * Customers join through TicketService so the seed obeys the same rules as real use.
 * The slugs keep the old `demo-queue-123` / `demo-queue-456` links and QR codes working.
 */
export async function seedDemo(repos: Repositories, services: Services, now = new Date()): Promise<void> {
  if (await repos.businesses.findById(DEMO_BUSINESS_ID)) return

  await repos.businesses.create({
    id: DEMO_BUSINESS_ID,
    name: "easyQ Demo",
    slug: "easyq-demo",
    kind: "clinic",
    address: "12 MG Road, Pune",
    timezone: "Asia/Kolkata",
    isDemo: true,
    settings: {
      ...DEFAULT_SETTINGS,
      welcomeMessage: "Welcome to easyQ Demo. Keep this page open, it updates live when it's your turn.",
      openingHours: [1, 2, 3, 4, 5, 6].map((day) => ({ day, open: "09:00", close: "18:00" })),
    },
    displayKey: DEMO_DISPLAY_KEY,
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
      serviceMinutes: q.serviceMinutes,
      createdAt: now,
    })
    for (const name of q.people) await services.tickets.join(q.id, { name })
  }

  // Before the counters: Counter 3 serves it.
  await repos.queues.create({ ...PREVIEW_QUEUE, businessId: DEMO_BUSINESS_ID, isOpen: true, maxSize: null, createdAt: now })

  for (const [i, c] of DEMO_COUNTERS.entries()) {
    await repos.counters.create({
      id: c.id,
      businessId: DEMO_BUSINESS_ID,
      name: c.name,
      queueIds: [...c.queueIds],
      isActive: true,
      isPaused: false,
      createdAt: new Date(now.getTime() + i),
    })
  }

  for (const [i, member] of DEMO_STAFF.entries()) {
    await repos.staff.create({
      ...member,
      businessId: DEMO_BUSINESS_ID,
      // Demo logins arrive in session 8; until then nobody signs in as the demo team.
      userId: null,
      inviteToken: member.status === "invited" ? DEMO_INVITE_TOKEN : null,
      invitedAt: new Date(now.getTime() + i),
      lastActiveAt: member.status === "active" ? now : null,
    })
  }

  const at = (minutes: number | undefined) => (minutes === undefined ? null : new Date(now.getTime() + minutes * 60_000))
  const day = serviceDay(now, "Asia/Kolkata")
  for (const [i, p] of PREVIEWS.entries()) {
    await repos.tickets.create({
      id: `demo-preview-${i + 1}`,
      token: p.token,
      businessId: DEMO_BUSINESS_ID,
      queueId: PREVIEW_QUEUE.id,
      serviceDay: day,
      number: await repos.tickets.nextNumber(PREVIEW_QUEUE.id, day),
      name: p.name,
      status: p.status,
      counterId: p.status === "called" ? "counter-3" : null,
      joinedAt: at(p.joined)!,
      calledAt: at(p.called),
      checkedInAt: at(p.checkedIn),
      servedAt: p.status === "served" ? at(p.ended) : null,
      endedAt: at(p.ended),
      replacedById: null,
      movedBackAt: null,
    })
  }
}
