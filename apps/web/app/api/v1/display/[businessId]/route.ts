import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.display, async ({ services, input }) => ({
  display: await services.display.get(input.params.businessId, input.query.key),
}))
