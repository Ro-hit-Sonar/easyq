import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.rejoin, async ({ services, input }) => ({
  ticket: await services.tickets.rejoin(input.params.token),
}))
