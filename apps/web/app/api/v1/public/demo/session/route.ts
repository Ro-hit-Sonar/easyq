import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const POST = route(endpoints.demoSession, async ({ services, input }) => ({ session: await services.demo.session(input.body.role) }))
