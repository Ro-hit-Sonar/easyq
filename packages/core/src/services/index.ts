import { createConsoleLogger } from "../logger"
import { type Clock, type DemoSignIn, type IdGenerator, noPush, type PushSender, type Random, randomIds, type Repositories, systemClock } from "../ports"
import type { Logger } from "../logger"
import { AccountService } from "./account-service"
import { BusinessService } from "./business-service"
import { ContactService } from "./contact-service"
import { DemoService } from "./demo-service"
import { CounterService } from "./counter-service"
import { DisplayService } from "./display-service"
import { InsightsService } from "./insights-service"
import { JobService } from "./job-service"
import { NotificationService } from "./notification-service"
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
  notifications: NotificationService
  jobs: JobService
  demo: DemoService
}

export interface CreateServicesOptions {
  clock?: Clock
  ids?: IdGenerator
  logger?: Logger
  /** Web push delivery; defaults to sending nothing. */
  push?: PushSender
  /** Signs in the shared demo logins ("Try the demo"); without it the demo session endpoint answers 501. */
  demoSignIn?: DemoSignIn
  /** Randomness for the demo simulation; seeded in tests and in the history seed. */
  random?: Random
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
  const notifications = new NotificationService(deps, options.push ?? noPush)
  const tickets = new TicketService(deps, notifications)
  const demo = new DemoService(deps, tickets, options.random ?? Math.random, options.demoSignIn ?? null)
  return {
    accounts,
    queues,
    tickets,
    counters,
    business: new BusinessService(deps),
    staff,
    onboarding: new OnboardingService(deps, queues, counters, staff, accounts),
    insights: new InsightsService(deps),
    display: new DisplayService(deps),
    contact: new ContactService(deps),
    system: new SystemService(deps),
    notifications,
    jobs: new JobService(deps, tickets, notifications, demo),
    demo,
  }
}

export {
  AccountService,
  BusinessService,
  ContactService,
  CounterService,
  DemoService,
  DisplayService,
  InsightsService,
  JobService,
  NotificationService,
  OnboardingService,
  QueueService,
  StaffService,
  SystemService,
  TicketService,
}
export type { ServiceDeps } from "./deps"
