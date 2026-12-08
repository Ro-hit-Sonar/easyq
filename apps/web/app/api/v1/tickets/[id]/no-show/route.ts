import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.markNoShow, async ({ services, actor, input }) => ({
  ticket: await services.tickets.markNoShow(actor(), input.params.id),
}))
