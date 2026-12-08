import type { Counter, UpdateCounterBody } from "@easyq/contracts"
import type { z } from "zod"
import { type Actor, assertOwner, assertSameBusiness } from "../actor"
import { notFound, validation } from "../errors"
import { toCounter } from "../mappers"
import type { ServiceDeps } from "./deps"

export class CounterService {
  constructor(private readonly deps: ServiceDeps) {}

  /** The business's counters, in the order they were set up. */
  async list(actor: Actor): Promise<Counter[]> {
    const counters = await this.deps.repos.counters.listByBusiness(actor.businessId)
    return counters.map(toCounter)
  }

  /** Staff may pause or resume a counter; everything else is for the owner. */
  async update(actor: Actor, id: string, input: z.output<typeof UpdateCounterBody>): Promise<Counter> {
    const counter = await this.deps.repos.counters.findById(id)
    if (!counter) throw notFound("Counter")
    assertSameBusiness(actor, counter.businessId)
    const { isPaused, ...ownerFields } = input
    if (Object.values(ownerFields).some((v) => v !== undefined)) assertOwner(actor)
    if (input.queueIds) {
      const own = new Set((await this.deps.repos.queues.listByBusiness(counter.businessId)).map((q) => q.id))
      if (!input.queueIds.every((q) => own.has(q))) throw validation("A counter can only serve this business's queues")
    }
    const updated = await this.deps.repos.counters.update(id, { ...ownerFields, ...(isPaused === undefined ? {} : { isPaused }) })
    this.deps.logger.info("counter.updated", { counterId: id, fields: Object.keys(input) })
    return toCounter(updated)
  }
}
