import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const DELETE = route(endpoints.deleteQueue, async ({ services, actor, input }) => {
  await services.queues.remove(actor(), input.params.id)
  return { ok: true as const }
})
