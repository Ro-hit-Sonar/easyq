import { withSentryConfig } from "@sentry/nextjs/config"

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Workspace packages export TypeScript source.
  transpilePackages: ["@easyq/contracts", "@easyq/core", "@easyq/db", "@easyq/auth", "@easyq/push"],
  images: {
    unoptimized: true,
  },
}

// Sentry: error reporting is switched on at runtime by NEXT_PUBLIC_SENTRY_DSN (sentry.*.config.ts,
// instrumentation-client.ts). Source maps are uploaded only when SENTRY_AUTH_TOKEN is set (Vercel).
export default withSentryConfig(nextConfig, {
  org: "personal-porject",
  project: "easyq",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  silent: !process.env.CI,
  widenClientFileUpload: true,
  webpack: {
    treeshake: { removeDebugLogging: true },
  },
})
