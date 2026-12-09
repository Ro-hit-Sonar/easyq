import type { HealthResponse } from "@easyq/contracts"
import type { z } from "zod"
import type { ServiceDeps } from "./deps"

export class SystemService {
  constructor(private readonly deps: ServiceDeps) {}

  /**
   * Liveness. It touches the database, so the GitHub Actions keep-alive ping keeps the
   * Supabase free project from pausing. A database error throws (500), failing the ping loudly.
   */
  async health(): Promise<z.output<typeof HealthResponse>> {
    await this.deps.repos.system.ping()
    return { status: "ok", database: "ok", time: this.deps.clock.now().toISOString() }
  }
}
