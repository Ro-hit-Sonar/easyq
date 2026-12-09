import {
  type Endpoint,
  type EndpointResponse,
  type ErrorCode,
  type ErrorResponse,
  endpoints,
  errorStatus,
  matchPath,
  type ParsedInput,
} from "@easyq/contracts"
import { type Actor, type Identity, isAppError, type Services } from "@easyq/core"
import * as Sentry from "@sentry/nextjs"
import { createHash, timingSafeEqual } from "node:crypto"
import { ZodError, type z } from "zod"
import { jobSecret } from "./env"
import { authenticate, getLogger, getServices } from "./services"
import { clientKey, isRateLimited } from "./rate-limit"

const API_PREFIX = "/api"

interface HandlerContext<E extends Endpoint> {
  input: ParsedInput<E>
  services: Services
  /** The caller's place in their business. Only on `owner`/`staff` endpoints. */
  actor: () => Actor
  /** The signed-in person. On `user`, `owner` and `staff` endpoints. */
  identity: () => Identity
  request: Request
}

const SIGNED_IN: ReadonlySet<string> = new Set(["user", "staff", "owner"])
const MEMBERS: ReadonlySet<string> = new Set(["staff", "owner"])

/** Constant-time comparison of the job secret (hashing first makes the lengths equal). */
function isJobSecret(given: string | null): boolean {
  const expected = jobSecret()
  if (!expected || !given) return false
  const digest = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(digest(given), digest(expected))
}

const missing = (what: string) => () => {
  throw new Error(`${what} is not available on this endpoint`)
}

export function errorResponse(code: ErrorCode, message: string): Response {
  const body: ErrorResponse = { error: { code, message } }
  return Response.json(body, { status: errorStatus[code] })
}

const zodMessage = (error: ZodError) =>
  error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; ")

async function readJson(request: Request): Promise<unknown> {
  const text = await request.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new ZodError([{ code: "custom", path: [], message: "Request body must be JSON" }])
  }
}

/**
 * Turns a contract endpoint plus a one-line call into a Next.js route handler:
 * validate the request, call a core service, validate and return the response,
 * and map every failure to `{ error: { code, message } }`.
 */
export function route<E extends Endpoint>(
  endpoint: E,
  handler: (ctx: HandlerContext<E>) => Promise<z.input<E["response"]>>,
) {
  return async (request: Request): Promise<Response> => {
    const logger = getLogger()
    try {
      if (endpoint.access === "public" && isRateLimited(clientKey(request))) {
        return errorResponse("RATE_LIMITED", "Too many requests, please slow down")
      }
      // Who may call: a verified token for signed-in endpoints, and a business for member ones.
      // Which role may do what is checked by the services.
      if (endpoint.access === "internal" && !isJobSecret(request.headers.get("x-job-secret"))) {
        if (!jobSecret()) logger.warn("jobs.secret_not_set", { path: endpoint.path })
        return errorResponse("UNAUTHORIZED", "Not allowed")
      }
      let actor: () => Actor = missing("actor")
      let identity: () => Identity = missing("identity")
      if (SIGNED_IN.has(endpoint.access)) {
        const caller = await authenticate(request)
        if (!caller.identity) return errorResponse("UNAUTHORIZED", "Please log in to continue")
        const who = caller.identity
        identity = () => who
        if (MEMBERS.has(endpoint.access)) {
          if (!caller.actor) return errorResponse("FORBIDDEN", "Set up your business or accept an invite first")
          const member = caller.actor
          actor = () => member
        }
      }

      const url = new URL(request.url)
      const pathname = url.pathname.slice(API_PREFIX.length)
      const input = {
        params: endpoint.params?.parse(matchPath(endpoint.path, pathname) ?? {}),
        query: endpoint.query?.parse(Object.fromEntries(url.searchParams)),
        body: endpoint.body ? endpoint.body.parse(await readJson(request)) : undefined,
      } as unknown as ParsedInput<E>

      const services = await getServices()
      const result = await handler({ input, services, actor, identity, request })

      const parsed = endpoint.response.safeParse(result)
      if (!parsed.success) {
        logger.error("response.contract_mismatch", { path: endpoint.path, issues: parsed.error.issues })
        Sentry.captureException(parsed.error, { tags: { endpoint: endpoint.path, kind: "contract_mismatch" } })
        return errorResponse("INTERNAL", "Something went wrong")
      }
      return Response.json(parsed.data as EndpointResponse<E>)
    } catch (error) {
      if (isAppError(error)) return errorResponse(error.code, error.message)
      if (error instanceof ZodError) return errorResponse("VALIDATION", zodMessage(error))
      logger.error("request.failed", {
        path: endpoint.path,
        error: error instanceof Error ? { message: error.message, stack: error.stack } : String(error),
      })
      // route() answers with JSON, so Next's onRequestError never sees these: report them here.
      // AppErrors and validation errors above are expected 4xx answers and aren't reported.
      Sentry.captureException(error, { tags: { endpoint: endpoint.path } })
      return errorResponse("INTERNAL", "Something went wrong")
    }
  }
}

/** For /api/v1 paths with no handler yet: 501 if the contract defines them, else 404. */
export async function notImplemented(request: Request): Promise<Response> {
  const pathname = new URL(request.url).pathname.slice(API_PREFIX.length)
  const known = Object.values(endpoints).some(
    (e) => e.method === request.method && matchPath(e.path, pathname) !== null,
  )
  return known
    ? errorResponse("NOT_IMPLEMENTED", "This endpoint is not available yet")
    : errorResponse("NOT_FOUND", "No such endpoint")
}
