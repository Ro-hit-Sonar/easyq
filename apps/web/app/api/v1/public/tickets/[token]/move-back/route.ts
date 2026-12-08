import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.moveBack, async ({ services, input }) => ({
  ticket: await services.tickets.moveBack(input.params.token),
}))
