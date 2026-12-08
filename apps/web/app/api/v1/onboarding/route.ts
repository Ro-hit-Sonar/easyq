import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.onboarding, async ({ services, actor, input }) => services.onboarding.run(actor(), input.body))
