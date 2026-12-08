import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.me, async ({ services, identity }) => services.accounts.me(identity()))
