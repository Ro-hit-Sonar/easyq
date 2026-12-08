import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.transferTicket, async ({ services, actor, input }) => ({
  ticket: await services.tickets.transfer(actor(), input.params.id, input.body),
}))
