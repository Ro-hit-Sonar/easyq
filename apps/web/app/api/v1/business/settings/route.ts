import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const PATCH = route(endpoints.updateSettings, async ({ services, actor, input }) => ({
  settings: await services.business.updateSettings(actor(), input.body),
}))
