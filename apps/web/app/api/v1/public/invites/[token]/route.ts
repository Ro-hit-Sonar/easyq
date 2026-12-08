import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.getInvite, async ({ services, input }) => services.accounts.previewInvite(input.params.token))
