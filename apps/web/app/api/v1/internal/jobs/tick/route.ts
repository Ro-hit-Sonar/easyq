import { endpoints } from "@easyq/contracts"
import { route } from "@/lib/server/http"

// Called every minute by Supabase pg_cron (pg_net) with the x-job-secret header.
export const POST = route(endpoints.jobTick, ({ services }) => services.jobs.tick())
