// Sentry for the Node.js server (route handlers, server components). Loaded by instrumentation.ts.
// Off unless NEXT_PUBLIC_SENTRY_DSN is set, so local runs, tests and CI send nothing.
import * as Sentry from "@sentry/nextjs"

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  // Free tier: a tenth of requests traced is plenty for a portfolio app.
  tracesSampleRate: 0.1,
})
