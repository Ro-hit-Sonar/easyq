import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

// POST /v1/public/queues/:id/tickets
export const POST = route(endpoints.joinQueue, async ({ services, input }) => ({
  ticket: await services.tickets.join(input.params.id, input.body),
}))
