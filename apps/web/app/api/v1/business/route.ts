import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.getBusiness, async ({ services, actor }) => services.business.get(actor()))

export const PATCH = route(endpoints.updateBusiness, async ({ services, actor, input }) => ({
  business: await services.business.update(actor(), input.body),
}))
