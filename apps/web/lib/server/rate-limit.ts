/**
 * Fixed-window, per-client limit for public endpoints. In-memory, so it is per
 * server instance; good enough for a portfolio deployment.
 */
const WINDOW_MS = 60_000
const LIMIT = 120

const hits = new Map<string, { count: number; resetAt: number }>()

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local"
}

export function isRateLimited(key: string, now = Date.now()): boolean {
  const entry = hits.get(key)
  if (!entry || entry.resetAt <= now) {
    if (hits.size > 10_000) hits.clear()
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  entry.count += 1
  return entry.count > LIMIT
}
