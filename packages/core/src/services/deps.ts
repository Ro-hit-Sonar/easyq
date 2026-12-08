import type { Logger } from "../logger"
import type { Clock, IdGenerator, Repositories } from "../ports"

/** Everything a service needs. No framework, ORM or provider types. */
export interface ServiceDeps {
  repos: Repositories
  clock: Clock
  ids: IdGenerator
  logger: Logger
}
