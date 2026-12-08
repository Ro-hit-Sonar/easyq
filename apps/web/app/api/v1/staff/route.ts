import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const GET = route(endpoints.listStaff, async ({ services, actor }) => ({
  staff: await services.staff.list(actor()),
}))

export const POST = route(endpoints.inviteStaff, async ({ services, actor, input }) => ({
  staff: await services.staff.invite(actor(), input.body),
}))
