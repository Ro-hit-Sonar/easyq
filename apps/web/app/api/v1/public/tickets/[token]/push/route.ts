import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.subscribePush, async ({ services, input }) => {
  await services.notifications.subscribe(input.params.token, input.body)
  return { ok: true as const }
})
