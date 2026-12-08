import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.getVenue, async ({ services, input }) => ({
  venue: await services.queues.getVenue(input.params.slug),
}))
