import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.markServed, async ({ services, actor, input }) => ({
  ticket: await services.tickets.markServed(actor(), input.params.id),
}))
