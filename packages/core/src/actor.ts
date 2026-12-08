import type { Role } from "@easyq/contracts"
import { forbidden } from "./errors"

/** Who is calling an owner/staff method. Session 6 builds it from the verified token. */
export interface Actor {
  userId: string
  businessId: string
  role: Role
}

export function assertSameBusiness(actor: Actor, businessId: string): void {
  if (actor.businessId !== businessId) throw forbidden()
}

export function assertOwner(actor: Actor): void {
  if (actor.role !== "owner") throw forbidden("Only the owner can do this")
}

/** Owners and managers: editing queues and seeing reports. */
export function assertManager(actor: Actor): void {
  if (actor.role !== "owner" && actor.role !== "manager") throw forbidden("Only owners and managers can do this")
}
