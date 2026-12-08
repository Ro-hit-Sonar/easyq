import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.analyticsOverview, async ({ services, actor, input }) => ({
  overview: await services.insights.overview(actor(), input.query.range),
}))
