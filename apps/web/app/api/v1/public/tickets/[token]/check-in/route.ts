import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.checkIn, async ({ services, input }) => ({
  ticket: await services.tickets.checkIn(input.params.token),
}))
