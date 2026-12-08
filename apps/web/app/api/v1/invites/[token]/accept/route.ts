import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.acceptInvite, async ({ services, identity, input }) =>
  services.accounts.acceptInvite(identity(), input.params.token),
)
