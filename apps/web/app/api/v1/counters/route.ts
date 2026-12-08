import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.listCounters, async ({ services, actor }) => ({
  counters: await services.counters.list(actor()),
}))

export const POST = route(endpoints.createCounter, async ({ services, actor, input }) => ({
  counter: await services.counters.create(actor(), input.body),
}))
