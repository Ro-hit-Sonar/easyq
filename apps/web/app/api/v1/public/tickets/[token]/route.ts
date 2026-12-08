import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.getTicket, async ({ services, input }) => ({
  ticket: await services.tickets.getByToken(input.params.token),
}))
