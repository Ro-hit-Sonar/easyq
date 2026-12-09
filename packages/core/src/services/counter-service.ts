import type { Counter, CreateCounterBody, UpdateCounterBody } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertOwner, assertSameBusiness } from "../actor"
import { conflict, notFound, validation } from "../errors"
import { toCounter } from "../mappers"
import type { ServiceDeps } from "./deps"
import { assertNotDemo } from "./demo-service"

export class CounterService {
  constructor(private readonly deps: ServiceDeps) {}

  /** The business's counters, in the order they were set up. */
  async list(actor: Actor): Promise<Counter[]> {
    const counters = await this.deps.repos.counters.listByBusiness(actor.businessId)
    return counters.map(toCounter)
  }

  async create(actor: Actor, input: z.output<typeof CreateCounterBody>): Promise<Counter> {
    assertOwner(actor)
    await this.assertOwnQueues(actor.businessId, input.queueIds)
    await this.assertNameFree(actor.businessId, input.name)
    const record = {
      id: this.deps.ids.id(),
      businessId: actor.businessId,
      name: input.name,
      queueIds: input.queueIds,
      isActive: true,
      isPaused: false,
      createdAt: this.deps.clock.now(),
    }
    await this.deps.repos.counters.create(record)
    this.deps.logger.info("counter.created", { counterId: record.id })
    return toCounter(record)
  }

  /** Removes a counter; staff assigned to it become unassigned. Tickets keep their history. */
  async remove(actor: Actor, id: string): Promise<void> {
    assertOwner(actor)
    const counter = await this.deps.repos.counters.findById(id)
    if (!counter) throw notFound("Counter")
    assertSameBusiness(actor, counter.businessId)
    await assertNotDemo(this.deps, counter.businessId, "Deleting a counter")
    for (const member of await this.deps.repos.staff.listByBusiness(counter.businessId)) {
      if (member.counterId === id) await this.deps.repos.staff.update(member.id, { counterId: null })
    }
    await this.deps.repos.counters.delete(id)
    this.deps.logger.info("counter.deleted", { counterId: id })
  }

  /** Staff may pause or resume a counter; everything else is for the owner. */
  async update(actor: Actor, id: string, input: z.output<typeof UpdateCounterBody>): Promise<Counter> {
    const counter = await this.deps.repos.counters.findById(id)
    if (!counter) throw notFound("Counter")
    assertSameBusiness(actor, counter.businessId)
    const { isPaused, ...ownerFields } = input
    if (Object.values(ownerFields).some((v) => v !== undefined)) assertOwner(actor)
    if (input.queueIds) await this.assertOwnQueues(counter.businessId, input.queueIds)
    if (input.name !== undefined) await this.assertNameFree(counter.businessId, input.name, id)
    const updated = await this.deps.repos.counters.update(id, { ...ownerFields, ...(isPaused === undefined ? {} : { isPaused }) })
    this.deps.logger.info("counter.updated", { counterId: id, fields: Object.keys(input) })
    return toCounter(updated)
  }

  /** Counter names are unique in a business; staff pick counters by name. */
  private async assertNameFree(businessId: string, name: string, exceptId?: string): Promise<void> {
    const taken = (await this.deps.repos.counters.listByBusiness(businessId)).some(
      (c) => c.id !== exceptId && c.name.trim().toLowerCase() === name.trim().toLowerCase(),
    )
    if (taken) throw conflict(`There is already a counter called ${name}`)
  }

  private async assertOwnQueues(businessId: string, queueIds: string[]): Promise<void> {
    const own = new Set((await this.deps.repos.queues.listByBusiness(businessId)).map((q) => q.id))
    if (!queueIds.every((q) => own.has(q))) throw validation("A counter can only serve this business's queues")
  }
}
