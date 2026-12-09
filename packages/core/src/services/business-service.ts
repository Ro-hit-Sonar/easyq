import type { Business, GetBusinessResponse, Settings, UpdateBusinessBody, UpdateSettingsBody } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertOwner } from "../actor"
import { notFound, validation } from "../errors"
import { toBusiness } from "../mappers"
import type { BusinessRecord } from "../ports"
import type { ServiceDeps } from "./deps"
import { assertNotDemo } from "./demo-service"

/** Opening hours must close after they open. */
function assertHours(hours: Settings["openingHours"]): void {
  for (const h of hours) if (h.close <= h.open) throw validation(`Closing time must be after opening time (day ${h.day})`)
}

export class BusinessService {
  constructor(private readonly deps: ServiceDeps) {}

  /** The owner's business, its settings and the TV display key. */
  async get(actor: Actor): Promise<z.input<typeof GetBusinessResponse>> {
    assertOwner(actor)
    const business = await this.business(actor.businessId)
    return { business: toBusiness(business), settings: business.settings, displayKey: business.displayKey }
  }

  async update(actor: Actor, input: z.output<typeof UpdateBusinessBody>): Promise<Business> {
    assertOwner(actor)
    await this.business(actor.businessId)
    await assertNotDemo(this.deps, actor.businessId, "Renaming the demo business")
    const updated = await this.deps.repos.businesses.update(actor.businessId, input)
    this.deps.logger.info("business.updated", { businessId: actor.businessId, fields: Object.keys(input) })
    return toBusiness(updated)
  }

  /** Changes some settings; the rest keep their values. */
  async updateSettings(actor: Actor, input: z.output<typeof UpdateSettingsBody>): Promise<Settings> {
    assertOwner(actor)
    const business = await this.business(actor.businessId)
    if (input.openingHours) assertHours(input.openingHours)
    const settings: Settings = { ...business.settings, ...input }
    await this.deps.repos.businesses.update(business.id, { settings })
    this.deps.logger.info("business.settings_updated", { businessId: business.id, fields: Object.keys(input) })
    return settings
  }

  private async business(id: string): Promise<BusinessRecord> {
    const business = await this.deps.repos.businesses.findById(id)
    if (!business) throw notFound("Business")
    return business
  }
}

export { assertHours }
