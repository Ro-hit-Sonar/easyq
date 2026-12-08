import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

export const PATCH = route(endpoints.updateStaff, async ({ services, actor, input }) => ({
  staff: await services.staff.update(actor(), input.params.id, input.body),
}))

export const DELETE = route(endpoints.removeStaff, async ({ services, actor, input }) => {
  await services.staff.remove(actor(), input.params.id)
  return { ok: true as const }
})
