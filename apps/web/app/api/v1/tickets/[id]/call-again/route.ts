import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.callAgain, async ({ services, actor, input }) => ({
  ticket: await services.tickets.callAgain(actor(), input.params.id),
}))
