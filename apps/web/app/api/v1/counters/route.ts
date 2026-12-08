import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.listCounters, async ({ services, actor }) => ({
  counters: await services.counters.list(actor()),
}))
