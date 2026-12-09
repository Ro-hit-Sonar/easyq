import { buildPath, type EndpointName, type EndpointResponse, endpoints, type ErrorCode, ErrorResponse, errorStatus } from "@easyq/contracts"
import { API_URL } from "./env"

/**
 * Calls a v1 endpoint over real HTTP. Nothing here knows which backend answers:
 * the same suite runs against Next.js today and NestJS after the move.
 */
export interface CallOptions {
  params?: Record<string, string>
  query?: Record<string, string>
  body?: unknown
  /** Bearer token. */
  token?: string | null
  /** Raw Authorization header (overrides `token`). */
  authorization?: string
  headers?: Record<string, string>
}

/** Every endpoint whose reply was checked against the contract, for the coverage test. */
export const checked = new Set<EndpointName>()

export async function call(name: EndpointName, options: CallOptions = {}): Promise<{ status: number; json: unknown }> {
  const e = endpoints[name]
  const search = options.query ? `?${new URLSearchParams(options.query)}` : ""
  const headers: Record<string, string> = {
    // Each call is its own client, so the per-IP rate limit of a local server never trips.
    "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250) + 1}`,
    ...options.headers,
  }
  if (options.body !== undefined) headers["content-type"] = "application/json"
  if (options.token) headers.authorization = `Bearer ${options.token}`
  if (options.authorization !== undefined) headers.authorization = options.authorization
  const response = await fetch(`${API_URL}${buildPath(e.path, options.params)}${search}`, {
    method: e.method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const text = await response.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }
  return { status: response.status, json }
}

const describeReply = (name: string, status: number, json: unknown) =>
  `${name} → ${status} ${JSON.stringify(json).slice(0, 300)}`

/** A 2xx reply that matches the endpoint's response schema exactly. */
export async function ok<N extends EndpointName>(name: N, options: CallOptions = {}): Promise<EndpointResponse<(typeof endpoints)[N]>> {
  const { status, json } = await call(name, options)
  if (status < 200 || status >= 300) throw new Error(describeReply(name, status, json))
  const parsed = endpoints[name].response.safeParse(json)
  if (!parsed.success) throw new Error(`${name}: response doesn't match the contract: ${parsed.error.message}`)
  checked.add(name)
  return parsed.data
}

/** An error reply in the contract's error shape, with the status the contract maps `code` to. */
export async function fails(name: EndpointName, code: ErrorCode, options: CallOptions = {}): Promise<string> {
  const { status, json } = await call(name, options)
  const parsed = ErrorResponse.safeParse(json)
  if (!parsed.success) throw new Error(`${name}: error body doesn't match the contract: ${describeReply(name, status, json)}`)
  if (parsed.data.error.code !== code || status !== errorStatus[code]) {
    throw new Error(`${name}: expected ${code} (${errorStatus[code]}), got ${describeReply(name, status, json)}`)
  }
  checked.add(name)
  return parsed.data.error.message
}
