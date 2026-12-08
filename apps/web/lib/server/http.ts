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
import { type Actor, isAppError, type Services } from "@easyq/core"
import { ZodError, type z } from "zod"
import { getActor, getLogger, getServices } from "./services"
import { clientKey, isRateLimited } from "./rate-limit"

const API_PREFIX = "/api"

interface HandlerContext<E extends Endpoint> {
  input: ParsedInput<E>
  services: Services
  /** The caller. Only meaningful on owner/staff endpoints. */
  actor: () => Actor
  request: Request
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
      const url = new URL(request.url)
      const pathname = url.pathname.slice(API_PREFIX.length)
      const input = {
        params: endpoint.params?.parse(matchPath(endpoint.path, pathname) ?? {}),
        query: endpoint.query?.parse(Object.fromEntries(url.searchParams)),
        body: endpoint.body ? endpoint.body.parse(await readJson(request)) : undefined,
      } as unknown as ParsedInput<E>

      const services = await getServices()
      const result = await handler({ input, services, actor: () => getActor(request), request })

      const parsed = endpoint.response.safeParse(result)
      if (!parsed.success) {
        logger.error("response.contract_mismatch", { path: endpoint.path, issues: parsed.error.issues })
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
