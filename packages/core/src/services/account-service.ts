import type { InvitePreviewResponse, MeResponse } from "@easyq/contracts"
import type { z } from "zod"
import type { Actor } from "../actor"
import { AppError, conflict, notFound } from "../errors"
import type { Identity, StaffRecord } from "../ports"
import type { ServiceDeps } from "./deps"

/** `lastActiveAt` is refreshed at most this often, so reads don't turn into writes. */
const ACTIVE_REFRESH_MS = 5 * 60_000

/**
 * Who a signed-in person is inside easyQ. The token says who they are (Identity);
 * their staff row says which business they belong to and with what role (Actor).
 */
export class AccountService {
  constructor(private readonly deps: ServiceDeps) {}

  /** The Actor for a verified identity, or null when they belong to no business yet. */
  async resolve(identity: Identity): Promise<Actor | null> {
    const member = await this.deps.repos.staff.findByUserId(identity.userId)
    if (!member) return null
    await this.touch(member)
    return { userId: identity.userId, businessId: member.businessId, role: member.role }
  }

  async me(identity: Identity): Promise<MeResponse> {
    const member = await this.deps.repos.staff.findByUserId(identity.userId)
    const business = member ? await this.deps.repos.businesses.findById(member.businessId) : null
    return {
      user: { id: identity.userId, email: identity.email, name: identity.name || member?.name || identity.email },
      membership:
        member && business
          ? {
              businessId: business.id,
              businessName: business.name,
              role: member.role,
              staffId: member.id,
              counterId: member.counterId,
              isDemo: business.isDemo,
            }
          : null,
    }
  }

  /** What the invite page shows before signing in. */
  async previewInvite(token: string): Promise<z.input<typeof InvitePreviewResponse>> {
    const invite = await this.openInvite(token)
    const business = await this.deps.repos.businesses.findById(invite.businessId)
    if (!business) throw notFound("Invite")
    return { invite: { businessName: business.name, role: invite.role, email: invite.email } }
  }

  /**
   * Joins the signed-in person to the business that invited them. The link is the proof:
   * whoever holds it may take the seat, once. An account belongs to one business.
   */
  async acceptInvite(identity: Identity, token: string): Promise<MeResponse> {
    const invite = await this.openInvite(token)
    const existing = await this.deps.repos.staff.findByUserId(identity.userId)
    if (existing) {
      throw conflict(
        existing.businessId === invite.businessId
          ? "You're already on this team"
          : "This account already belongs to another business. Sign in with a different account to accept.",
      )
    }
    await this.deps.repos.staff.update(invite.id, {
      userId: identity.userId,
      status: "active",
      inviteToken: null,
      name: identity.name || invite.name,
      lastActiveAt: this.deps.clock.now(),
    })
    this.deps.logger.info("staff.joined", { staffId: invite.id, businessId: invite.businessId })
    return this.me(identity)
  }

  private async openInvite(token: string): Promise<StaffRecord> {
    const invite = token ? await this.deps.repos.staff.findByInviteToken(token) : null
    if (!invite || invite.status !== "invited") {
      throw new AppError("NOT_FOUND", "This invite link is no longer valid. Ask for a new one.")
    }
    return invite
  }

  private async touch(member: StaffRecord): Promise<void> {
    const now = this.deps.clock.now()
    if (member.lastActiveAt && now.getTime() - member.lastActiveAt.getTime() < ACTIVE_REFRESH_MS) return
    await this.deps.repos.staff.update(member.id, { lastActiveAt: now })
  }
}
