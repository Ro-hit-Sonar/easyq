import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.callNext, async ({ services, actor, input }) => ({
  ticket: await services.tickets.callNext(actor(), input.params.id, input.body),
}))
