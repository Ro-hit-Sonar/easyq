import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.health, ({ services }) => services.system.health())
