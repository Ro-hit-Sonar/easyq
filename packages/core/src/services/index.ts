import { createConsoleLogger } from "../logger"
import { type Clock, type IdGenerator, randomIds, type Repositories, systemClock } from "../ports"
import type { Logger } from "../logger"
import { CounterService } from "./counter-service"
import { QueueService } from "./queue-service"
import { SystemService } from "./system-service"
import { TicketService } from "./ticket-service"

export interface Services {
  queues: QueueService
  tickets: TicketService
  counters: CounterService
  system: SystemService
}

export interface CreateServicesOptions {
  clock?: Clock
  ids?: IdGenerator
  logger?: Logger
}

/**
 * Wires every service to one set of repositories. Switching storage
 * (in-memory → Prisma) is a change to the `repos` argument only.
 */
export function createServices(repos: Repositories, options: CreateServicesOptions = {}): Services {
  const deps = {
    repos,
    clock: options.clock ?? systemClock,
    ids: options.ids ?? randomIds,
    logger: options.logger ?? createConsoleLogger("info"),
  }
  return {
    queues: new QueueService(deps),
    tickets: new TicketService(deps),
    counters: new CounterService(deps),
    system: new SystemService(deps),
  }
}

export { CounterService, QueueService, TicketService, SystemService }
export type { ServiceDeps } from "./deps"
