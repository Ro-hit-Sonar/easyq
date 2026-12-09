import type { Counter, OnboardingBody, OnboardingResponse, Queue, Staff } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertOwner } from "../actor"
import { notFound, validation } from "../errors"
import { toBusiness } from "../mappers"
import type { ServiceDeps } from "./deps"
import type { AccountService } from "./account-service"
import type { Identity } from "../ports"
import { DEFAULT_SETTINGS, DEFAULT_TIMEZONE } from "../defaults"
import { assertHours } from "./business-service"
import type { CounterService } from "./counter-service"
import { type QueueService, slugify } from "./queue-service"
import { nameFromEmail, type StaffService } from "./staff-service"

/**
 * Setup steps 2 to 4 in one go: names the owner's business, opens its services,
 * sets up counters and records team invites. Everything can be changed later.
 */
export class OnboardingService {
  constructor(
    private readonly deps: ServiceDeps,
    private readonly queues: QueueService,
    private readonly counters: CounterService,
    private readonly staff: StaffService,
    private readonly accounts: AccountService,
  ) {}

  /**
   * A signed-in person with no business yet gets a new one, with themselves as owner.
   * Someone already in a business must be its owner; it is then reconfigured.
   */
  async run(identity: Identity, input: z.output<typeof OnboardingBody>): Promise<z.input<typeof OnboardingResponse>> {
    assertHours(input.openingHours)
    for (const c of input.counters) {
      if (c.queues.some((i) => i >= input.queues.length)) throw validation(`${c.name} serves a service that isn't in the list`)
    }
    const actor = (await this.accounts.resolve(identity)) ?? (await this.createBusiness(identity, input))
    assertOwner(actor)
    const { businesses } = this.deps.repos
    const business = await businesses.findById(actor.businessId)
    if (!business) throw notFound("Business")

    // The demo keeps its slug so its posters keep working; a new business gets one from its name.
    const slug = business.isDemo ? business.slug : await this.uniqueSlug(input.businessName, business.id)
    const updated = await businesses.update(business.id, {
      name: input.businessName,
      kind: input.kind,
      address: input.address,
      slug,
      settings: { ...business.settings, openingHours: input.openingHours },
    })

    const queues: Queue[] = []
    for (const q of input.queues) queues.push(await this.queues.create(actor, { name: q.name, serviceMinutes: q.serviceMinutes }))

    const counters: Counter[] = []
    for (const c of input.counters) {
      counters.push(await this.counters.create(actor, { name: c.name, queueIds: [...new Set(c.queues)].map((i) => queues[i]!.id) }))
    }

    const staff: Staff[] = []
    for (const invite of input.invites) {
      // Someone already on the team is skipped rather than failing the whole setup.
      if (await this.deps.repos.staff.findByEmail(business.id, invite.email)) continue
      staff.push(await this.staff.invite(actor, { name: nameFromEmail(invite.email), email: invite.email, role: invite.role }))
    }

    this.deps.logger.info("onboarding.completed", {
      businessId: business.id,
      queues: queues.length,
      counters: counters.length,
      invites: staff.length,
    })
    return { business: toBusiness(updated), queues, counters, staff }
  }

  /** A fresh business owned by this person. Onboarding then fills it in. */
  private async createBusiness(identity: Identity, input: z.output<typeof OnboardingBody>): Promise<Actor> {
    const now = this.deps.clock.now()
    const business = await this.deps.repos.businesses.create({
      id: this.deps.ids.id(),
      name: input.businessName,
      slug: `${slugify(input.businessName)}-${this.deps.ids.shortCode()}`,
      kind: input.kind,
      address: input.address,
      timezone: DEFAULT_TIMEZONE,
      isDemo: false,
      settings: { ...DEFAULT_SETTINGS },
      displayKey: this.deps.ids.token(),
      createdAt: now,
    })
    await this.deps.repos.staff.create({
      id: this.deps.ids.id(),
      businessId: business.id,
      userId: identity.userId,
      name: identity.name || nameFromEmail(identity.email),
      email: identity.email.toLowerCase(),
      role: "owner",
      counterId: null,
      status: "active",
      inviteToken: null,
      invitedAt: now,
      lastActiveAt: now,
    })
    this.deps.logger.info("business.created", { businessId: business.id })
    return { userId: identity.userId, businessId: business.id, role: "owner" }
  }

  private async uniqueSlug(name: string, businessId: string): Promise<string> {
    const base = slugify(name)
    let slug = base
    for (let attempt = 0; attempt < 5; attempt++) {
      const taken = await this.deps.repos.businesses.findBySlug(slug)
      if (!taken || taken.id === businessId) return slug
      slug = `${base}-${this.deps.ids.shortCode()}`
    }
    return `${base}-${this.deps.ids.shortCode()}`
  }
}
