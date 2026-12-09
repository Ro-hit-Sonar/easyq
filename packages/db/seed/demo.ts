import {
  type BusinessRecord,
  type Clock,
  type CounterRecord,
  createInMemoryRepositories,
  createServices,
  DEFAULT_SETTINGS,
  type FeedbackRecord,
  type QueueRecord,
  type Repositories,
  seededRandom,
  serviceDay,
  silentLogger,
  type StaffRecord,
  type TicketRecord,
} from "@easyq/core"

/**
 * City Clinic, the shared demo: a busy clinic that is open 24 hours, so it is live in any
 * time zone. `pnpm db:seed:demo` puts it in Postgres with two months of history; the app's
 * in-memory mode seeds it with a week. The nightly job resets it to these values.
 */
export const DEMO_BUSINESS_ID = "city-clinic"
export const DEMO_SLUG = "city-clinic"
/** The TV display link for the demo: `/display/city-clinic?key=city-clinic-display`. */
export const DEMO_DISPLAY_KEY = "city-clinic-display"
export const DEMO_TIMEZONE = "Asia/Kolkata"
export const DEMO_OWNER_STAFF_ID = "cc-owner"
/** The demo staff login works this counter; the simulation leaves it to them. */
export const DEMO_STAFF_MEMBER_ID = "cc-priya"

export const DEMO_QUEUES = [
  { id: "cc-consult", slug: "city-clinic-consultation", name: "General consultation", prefix: "A", serviceMinutes: 9 },
  { id: "cc-lab", slug: "city-clinic-lab-tests", name: "Lab tests", prefix: "B", serviceMinutes: 6 },
  { id: "cc-pharmacy", slug: "city-clinic-pharmacy", name: "Pharmacy", prefix: "C", serviceMinutes: 4 },
] as const

export const DEMO_COUNTERS = [
  { id: "cc-counter-1", name: "Counter 1", queueIds: ["cc-consult", "cc-lab"] },
  { id: "cc-counter-2", name: "Counter 2", queueIds: ["cc-consult"] },
  { id: "cc-counter-3", name: "Counter 3", queueIds: ["cc-lab"] },
  { id: "cc-counter-4", name: "Counter 4", queueIds: ["cc-pharmacy", "cc-consult"] },
] as const

const DEMO_STAFF = [
  { id: DEMO_OWNER_STAFF_ID, name: "Dr. Neha Arora", email: "neha.arora@cityclinic.example", role: "owner", counterId: null },
  { id: DEMO_STAFF_MEMBER_ID, name: "Priya Rao", email: "priya.rao@cityclinic.example", role: "staff", counterId: "cc-counter-1" },
  { id: "cc-arjun", name: "Arjun Mehta", email: "arjun.mehta@cityclinic.example", role: "manager", counterId: "cc-counter-2" },
  { id: "cc-sara", name: "Sara Khan", email: "sara.khan@cityclinic.example", role: "staff", counterId: "cc-counter-3" },
  { id: "cc-vikram", name: "Vikram Gill", email: "vikram.gill@cityclinic.example", role: "staff", counterId: "cc-counter-4" },
] as const

/** Auth user ids of the two demo logins, when they exist (Supabase). */
export interface DemoLogins {
  ownerUserId: string | null
  staffUserId: string | null
}

/** The demo's business, queues, counters and team as records (what the nightly reset restores). */
export function demoStructure(createdAt: Date, logins: DemoLogins = { ownerUserId: null, staffUserId: null }) {
  const business: BusinessRecord = {
    id: DEMO_BUSINESS_ID,
    name: "City Clinic",
    slug: DEMO_SLUG,
    kind: "clinic",
    address: "21 Residency Road, Bengaluru",
    timezone: DEMO_TIMEZONE,
    isDemo: true,
    settings: {
      ...DEFAULT_SETTINGS,
      welcomeMessage: "Welcome to City Clinic. Keep this page open: it updates live and alerts you when it's your turn.",
      openingHours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: "00:00", close: "23:59" })),
      targetWaitMinutes: 60,
    },
    displayKey: DEMO_DISPLAY_KEY,
    createdAt,
  }
  const at = (i: number) => new Date(createdAt.getTime() + i)
  const queues: QueueRecord[] = DEMO_QUEUES.map((q, i) => ({
    ...q,
    businessId: DEMO_BUSINESS_ID,
    isOpen: true,
    maxSize: null,
    createdAt: at(i),
  }))
  const counters: CounterRecord[] = DEMO_COUNTERS.map((c, i) => ({
    id: c.id,
    businessId: DEMO_BUSINESS_ID,
    name: c.name,
    queueIds: [...c.queueIds],
    isActive: true,
    // Counter 1 belongs to the demo staff login: it starts paused, ready for a visitor to resume.
    isPaused: c.id === "cc-counter-1" && logins.staffUserId !== null,
    createdAt: at(i),
  }))
  const staff: StaffRecord[] = DEMO_STAFF.map((s, i) => ({
    ...s,
    businessId: DEMO_BUSINESS_ID,
    userId: s.id === DEMO_OWNER_STAFF_ID ? logins.ownerUserId : s.id === DEMO_STAFF_MEMBER_ID ? logins.staffUserId : null,
    status: "active",
    inviteToken: null,
    invitedAt: at(i),
    lastActiveAt: createdAt,
  }))
  return { business, queues, counters, staff }
}

export interface DemoHistory {
  structure: ReturnType<typeof demoStructure>
  tickets: TicketRecord[]
  feedback: FeedbackRecord[]
}

class SteppingClock implements Clock {
  constructor(public current: Date) {}
  now() {
    return new Date(this.current)
  }
}

/**
 * Runs the demo for `days` days up to `now`, one minute at a time, through the real services
 * (DemoService.step → TicketService) on in-memory repositories with a stepping clock, so the
 * history obeys the same rules as live use. Running it against Postgres directly would take
 * hours; this takes seconds and the result is bulk-inserted. Finished days are moved out of the
 * store as it goes, so every step stays fast.
 */
export async function buildDemoHistory(options: { now: Date; days: number; seed?: number; logins?: DemoLogins }): Promise<DemoHistory> {
  const start = new Date(Math.floor((options.now.getTime() - options.days * 86_400_000) / 60_000) * 60_000)
  const repos = createInMemoryRepositories()
  const clock = new SteppingClock(start)
  let n = 0
  const services = createServices(repos, {
    clock,
    logger: silentLogger,
    random: seededRandom(options.seed ?? 20261209),
    ids: {
      id: () => `cc-${(++n).toString(36)}`,
      token: () => globalThis.crypto.randomUUID().replaceAll("-", "").slice(0, 24),
      shortCode: () => (++n).toString(36),
    },
  })
  // The history is simulated with every counter staffed; the demo logins only matter live.
  const structure = demoStructure(start, options.logins)
  await insertStructure(repos, demoStructure(start))

  const done: TicketRecord[] = []
  let day = serviceDay(start, DEMO_TIMEZONE)
  for (let t = start.getTime(); t <= options.now.getTime(); t += 60_000) {
    clock.current = new Date(t)
    const today = serviceDay(clock.current, DEMO_TIMEZONE)
    if (today !== day) {
      day = today
      for (const ticket of await repos.tickets.listByBusinessDays(DEMO_BUSINESS_ID, "1970-01-01", today)) {
        if (ticket.serviceDay < today && ticket.status !== "waiting" && ticket.status !== "called" && ticket.status !== "serving") {
          done.push(ticket)
          await repos.tickets.delete(ticket.id)
        }
      }
    }
    const business = (await repos.businesses.findById(DEMO_BUSINESS_ID))!
    await services.demo.step(business)
  }
  const rest = await repos.tickets.listByBusinessDays(DEMO_BUSINESS_ID, "1970-01-01", "9999-12-31")
  if (options.logins?.staffUserId) {
    // Counter 1 goes to the demo staff login, paused: whoever the simulation had there is done.
    for (const t of rest) {
      if (t.counterId === "cc-counter-1" && (t.status === "called" || t.status === "serving")) {
        Object.assign(t, { status: "served", checkedInAt: t.checkedInAt ?? options.now, servedAt: options.now, endedAt: options.now })
      }
    }
  }
  const feedback = await repos.feedback.listByBusinessSince(DEMO_BUSINESS_ID, new Date(0))
  return { structure, tickets: [...done, ...rest], feedback }
}

/** Creates the business, queues, counters and team in any repositories. */
export async function insertStructure(repos: Repositories, structure: ReturnType<typeof demoStructure>): Promise<void> {
  await repos.businesses.create(structure.business)
  for (const q of structure.queues) await repos.queues.create(q)
  for (const c of structure.counters) await repos.counters.create(c)
  for (const s of structure.staff) await repos.staff.create(s)
}

/**
 * The in-memory app's demo: City Clinic with `days` of history (a week by default, which
 * takes a second or two). Does nothing when it already exists. Postgres uses `pnpm db:seed:demo`.
 */
export async function seedDemo(repos: Repositories, options: { now?: Date; days?: number } = {}): Promise<void> {
  if (await repos.businesses.findById(DEMO_BUSINESS_ID)) return
  const history = await buildDemoHistory({ now: options.now ?? new Date(), days: options.days ?? 7 })
  await insertStructure(repos, history.structure)
  for (const t of history.tickets) await repos.tickets.create(t)
  for (const f of history.feedback) await repos.feedback.create(f)
}
