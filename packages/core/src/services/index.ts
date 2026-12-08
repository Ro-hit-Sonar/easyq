import { createConsoleLogger } from "../logger"
import { type Clock, type IdGenerator, randomIds, type Repositories, systemClock } from "../ports"
import type { Logger } from "../logger"
import { AccountService } from "./account-service"
import { BusinessService } from "./business-service"
import { ContactService } from "./contact-service"
import { CounterService } from "./counter-service"
import { DisplayService } from "./display-service"
import { InsightsService } from "./insights-service"
import { OnboardingService } from "./onboarding-service"
import { QueueService } from "./queue-service"
import { StaffService } from "./staff-service"
import { SystemService } from "./system-service"
import { TicketService } from "./ticket-service"

export interface Services {
  accounts: AccountService
  queues: QueueService
  tickets: TicketService
  counters: CounterService
  business: BusinessService
  staff: StaffService
  onboarding: OnboardingService
  insights: InsightsService
  display: DisplayService
  contact: ContactService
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
  const queues = new QueueService(deps)
  const counters = new CounterService(deps)
  const staff = new StaffService(deps)
  const accounts = new AccountService(deps)
  return {
    accounts,
    queues,
    tickets: new TicketService(deps),
    counters,
    business: new BusinessService(deps),
    staff,
    onboarding: new OnboardingService(deps, queues, counters, staff, accounts),
    insights: new InsightsService(deps),
    display: new DisplayService(deps),
    contact: new ContactService(deps),
    system: new SystemService(deps),
  }
}

export {
  AccountService,
  BusinessService,
  ContactService,
  CounterService,
  DisplayService,
  InsightsService,
  OnboardingService,
  QueueService,
  StaffService,
  SystemService,
  TicketService,
}
export type { ServiceDeps } from "./deps"
