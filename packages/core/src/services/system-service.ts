import type { HealthResponse } from "@easyq/contracts"
import type { z } from "zod"
import type { ServiceDeps } from "./deps"

export class SystemService {
  constructor(private readonly deps: ServiceDeps) {}

  /** Liveness. From session 5 on it also touches the database so Supabase stays awake. */
  async health(): Promise<z.output<typeof HealthResponse>> {
    return { status: "ok", time: this.deps.clock.now().toISOString() }
  }
}
