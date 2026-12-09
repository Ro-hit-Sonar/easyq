/**
 * Stores the minute job's target in Supabase Vault, where easyq.tick() (pg_cron) reads it:
 *   easyq_tick_url    POST target, e.g. https://<app>.vercel.app/api/v1/internal/jobs/tick
 *   easyq_job_secret  sent as x-job-secret; must equal the app's JOB_SECRET
 * Run once per environment, and again after moving the API (NestJS): only the URL changes.
 *
 *   JOB_TICK_URL=… pnpm db:jobs:setup      (JOB_SECRET and DIRECT_URL come from apps/web/.env.local)
 */
import { existsSync } from "node:fs"
import pg from "pg"

for (const file of ["../../apps/web/.env.local", ".env"]) if (existsSync(file)) process.loadEnvFile(file)

const url = process.env.JOB_TICK_URL
const secret = process.env.JOB_SECRET
const database = process.env.DIRECT_URL
if (!url || !secret || !database) {
  console.error("Set JOB_TICK_URL, JOB_SECRET and DIRECT_URL (Supabase session pooler).")
  process.exit(1)
}
if (!/^https?:\/\/.+\/api\/v1\/internal\/jobs\/tick$/.test(url)) {
  console.error(`JOB_TICK_URL should end in /api/v1/internal/jobs/tick, got ${url}`)
  process.exit(1)
}

const client = new pg.Client({ connectionString: database })
await client.connect()
try {
  for (const [name, value] of [
    ["easyq_tick_url", url],
    ["easyq_job_secret", secret],
  ] as const) {
    const { rows } = await client.query<{ id: string }>("SELECT id FROM vault.secrets WHERE name = $1", [name])
    if (rows[0]) await client.query("SELECT vault.update_secret($1, $2)", [rows[0].id, value])
    else await client.query("SELECT vault.create_secret($1, $2)", [value, name])
    console.log(`${rows[0] ? "Updated" : "Stored"} ${name}`)
  }
  const { rows: jobs } = await client.query<{ jobname: string; schedule: string }>(
    "SELECT jobname, schedule FROM cron.job WHERE jobname LIKE 'easyq-%' ORDER BY jobname",
  )
  console.log("Scheduled:", jobs.map((j) => `${j.jobname} (${j.schedule})`).join(", ") || "none — run pnpm db:deploy first")
} finally {
  await client.end()
}
