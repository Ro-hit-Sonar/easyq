import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const DELETE = route(endpoints.removeTicket, async ({ services, actor, input }) => {
  await services.tickets.remove(actor(), input.params.id)
  return { ok: true as const }
})
