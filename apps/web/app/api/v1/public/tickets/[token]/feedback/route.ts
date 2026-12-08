import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.sendFeedback, async ({ services, input }) => {
  await services.tickets.sendFeedback(input.params.token, input.body)
  return { ok: true as const }
})
