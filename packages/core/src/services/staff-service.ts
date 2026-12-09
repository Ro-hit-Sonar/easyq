import type { InviteStaffBody, Staff, UpdateStaffBody } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertOwner, assertSameBusiness } from "../actor"
import { conflict, notFound, validation } from "../errors"
import { toStaff } from "../mappers"
import type { StaffRecord } from "../ports"
import type { ServiceDeps } from "./deps"
import { assertNotDemo } from "./demo-service"

/** "priya.rao@x.in" → "Priya Rao": a name to show until the person sets their own. */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? email
  return (
    local
      .split(/[._-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ") || email
  )
}

export class StaffService {
  constructor(private readonly deps: ServiceDeps) {}

  async list(actor: Actor): Promise<Staff[]> {
    assertOwner(actor)
    return (await this.deps.repos.staff.listByBusiness(actor.businessId)).map(toStaff)
  }

  /**
   * Adds someone to the team as "invited" with a secret invite link (`invitePath`).
   * The owner sends the link; the person signs in through it and joins (AccountService.acceptInvite).
   */
  async invite(actor: Actor, input: z.output<typeof InviteStaffBody>): Promise<Staff> {
    assertOwner(actor)
    await assertNotDemo(this.deps, actor.businessId, "Inviting people")
    const email = input.email.trim().toLowerCase()
    if (await this.deps.repos.staff.findByEmail(actor.businessId, email)) throw conflict(`${email} is already on your team`)
    if (input.counterId) await this.assertCounter(actor, input.counterId)
    const record: StaffRecord = {
      id: this.deps.ids.id(),
      businessId: actor.businessId,
      userId: null,
      name: input.name.trim() || nameFromEmail(email),
      email,
      role: input.role,
      counterId: input.counterId ?? null,
      status: "invited",
      inviteToken: this.deps.ids.token(),
      invitedAt: this.deps.clock.now(),
      lastActiveAt: null,
    }
    await this.deps.repos.staff.create(record)
    this.deps.logger.info("staff.invited", { staffId: record.id, role: record.role })
    return toStaff(record)
  }

  async update(actor: Actor, id: string, input: z.output<typeof UpdateStaffBody>): Promise<Staff> {
    assertOwner(actor)
    const member = await this.member(actor, id)
    if (input.role !== undefined || input.name !== undefined) await assertNotDemo(this.deps, actor.businessId, "Changing the demo team")
    if (member.role === "owner" && input.role !== undefined) throw validation("The owner's role can't be changed")
    if (input.counterId) await this.assertCounter(actor, input.counterId)
    const updated = await this.deps.repos.staff.update(id, input)
    this.deps.logger.info("staff.updated", { staffId: id, fields: Object.keys(input) })
    return toStaff(updated)
  }

  async remove(actor: Actor, id: string): Promise<void> {
    assertOwner(actor)
    const member = await this.member(actor, id)
    await assertNotDemo(this.deps, actor.businessId, "Removing people")
    if (member.role === "owner") throw validation("The owner can't be removed")
    await this.deps.repos.staff.delete(id)
    this.deps.logger.info("staff.removed", { staffId: id })
  }

  private async member(actor: Actor, id: string): Promise<StaffRecord> {
    const member = await this.deps.repos.staff.findById(id)
    if (!member) throw notFound("Staff member")
    assertSameBusiness(actor, member.businessId)
    return member
  }

  private async assertCounter(actor: Actor, counterId: string): Promise<void> {
    const counter = await this.deps.repos.counters.findById(counterId)
    if (!counter || counter.businessId !== actor.businessId) throw validation("Choose one of your counters")
  }
}
