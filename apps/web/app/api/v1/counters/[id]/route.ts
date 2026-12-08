import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const PATCH = route(endpoints.updateCounter, async ({ services, actor, input }) => ({
  counter: await services.counters.update(actor(), input.params.id, input.body),
}))
