import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.leaveQueue, async ({ services, input }) => ({
  ticket: await services.tickets.leave(input.params.token),
}))
