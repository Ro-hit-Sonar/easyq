import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.listQueues, async ({ services, actor }) => ({
  queues: await services.queues.list(actor()),
}))

export const POST = route(endpoints.createQueue, async ({ services, actor, input }) => ({
  queue: await services.queues.create(actor(), input.body),
}))
