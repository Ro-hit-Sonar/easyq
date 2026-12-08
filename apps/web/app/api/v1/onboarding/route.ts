import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.onboarding, async ({ services, identity, input }) => services.onboarding.run(identity(), input.body))
