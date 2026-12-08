import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.contact, async ({ services, input }) => {
  await services.contact.submit(input.body)
  return { ok: true as const }
})
