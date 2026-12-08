import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

// GET /v1/public/queues/:slug (the folder is [key] because the sibling tickets route uses :id)
export const GET = route(endpoints.getPublicQueue, async ({ services, input }) => ({
  queue: await services.queues.getPublic(input.params.slug),
}))
