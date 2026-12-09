import {
  buildPath,
  type Endpoint,
  type EndpointInput,
  type EndpointResponse,
  endpoints as E,
  type ErrorCode,
  ErrorResponse,
  type PartSchema,
} from "@easyq/contracts"
import type { z } from "zod"
import { publicEnv } from "./env"

/**
 * The only way the frontend talks to the backend. Every function maps to one
 * v1 endpoint in @easyq/contracts; responses are validated against the contract.
 * Base URL comes from NEXT_PUBLIC_API_URL (default: this app's /api).
 */

export class ApiError extends Error {
  readonly code: ErrorCode
  readonly status: number
  constructor(code: ErrorCode, message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.code = code
    this.status = status
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError

/** Turns any thrown value into a message fit for a toast. */
export const errorMessage = (e: unknown, fallback = "Please try again.") =>
  e instanceof Error && e.message ? e.message : fallback

/**
 * How the client signs requests. The auth provider registers a getter for the current
 * Supabase access token; every call sends it as `Authorization: Bearer …` (never cookies),
 * so the same client works against NestJS.
 */
let accessToken: () => Promise<string | null> = async () => null
let onUnauthorized: () => void = () => {}

export function configureAuth(options: { accessToken: () => Promise<string | null>; onUnauthorized: () => void }) {
  accessToken = options.accessToken
  onUnauthorized = options.onUnauthorized
}

async function call<T extends Endpoint>(endpoint: T, input: EndpointInput<T>): Promise<EndpointResponse<T>> {
  // Scheduled-job endpoints take a server secret; the browser never calls them.
  if (endpoint.access === "internal") throw new Error(`${endpoint.path} is not callable from the browser`)
  const { params, query, body } = input as { params?: Record<string, string>; query?: Record<string, unknown>; body?: unknown }
  const search = query
    ? new URLSearchParams(
        Object.entries(query)
          .filter(([, v]) => v !== undefined && v !== null)
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : ""
  const url = `${publicEnv.NEXT_PUBLIC_API_URL}${buildPath(endpoint.path, params)}${search ? `?${search}` : ""}`

  const headers: Record<string, string> = {}
  if (body !== undefined) headers["Content-Type"] = "application/json"
  if (endpoint.access !== "public" && endpoint.access !== "display") {
    const token = await accessToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(url, {
      method: endpoint.method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    })
  } catch {
    throw new ApiError("INTERNAL", "Could not reach easyQ. Check your connection.", 0)
  }

  const json: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && endpoint.access !== "display") onUnauthorized()
    const parsed = ErrorResponse.safeParse(json)
    if (parsed.success) throw new ApiError(parsed.data.error.code, parsed.data.error.message, response.status)
    throw new ApiError("INTERNAL", `Request failed (${response.status})`, response.status)
  }

  const parsed = endpoint.response.safeParse(json)
  if (!parsed.success) throw new ApiError("INTERNAL", "Unexpected response from easyQ", response.status)
  return parsed.data
}

type Body<T extends Endpoint> = z.input<PartSchema<T, "body">>
type Query<T extends Endpoint> = z.input<PartSchema<T, "query">>

export const api = {
  public: {
    getVenue: (slug: string) => call(E.getVenue, { params: { slug } }),
    getQueue: (slug: string) => call(E.getPublicQueue, { params: { slug } }),
    joinQueue: (queueId: string, body: Body<typeof E.joinQueue>) => call(E.joinQueue, { params: { id: queueId }, body }),
    getTicket: (token: string) => call(E.getTicket, { params: { token } }),
    leave: (token: string) => call(E.leaveQueue, { params: { token } }),
    checkIn: (token: string) => call(E.checkIn, { params: { token } }),
    rejoin: (token: string) => call(E.rejoin, { params: { token } }),
    moveBack: (token: string) => call(E.moveBack, { params: { token } }),
    subscribePush: (token: string, body: Body<typeof E.subscribePush>) => call(E.subscribePush, { params: { token }, body }),
    sendFeedback: (token: string, body: Body<typeof E.sendFeedback>) => call(E.sendFeedback, { params: { token }, body }),
    contact: (body: Body<typeof E.contact>) => call(E.contact, { body }),
    getInvite: (token: string) => call(E.getInvite, { params: { token } }),
    demoSession: (role: "owner" | "staff") => call(E.demoSession, { body: { role } }),
  },
  account: {
    me: () => call(E.me, {}),
    acceptInvite: (token: string) => call(E.acceptInvite, { params: { token } }),
  },
  queues: {
    list: () => call(E.listQueues, {}),
    create: (body: Body<typeof E.createQueue>) => call(E.createQueue, { body }),
    update: (id: string, body: Body<typeof E.updateQueue>) => call(E.updateQueue, { params: { id }, body }),
    remove: (id: string) => call(E.deleteQueue, { params: { id } }),
    callNext: (id: string, body: Body<typeof E.callNext> = {}) => call(E.callNext, { params: { id }, body }),
  },
  tickets: {
    markServed: (id: string) => call(E.markServed, { params: { id } }),
    markNoShow: (id: string) => call(E.markNoShow, { params: { id } }),
    callAgain: (id: string) => call(E.callAgain, { params: { id } }),
    transfer: (id: string, body: Body<typeof E.transferTicket>) => call(E.transferTicket, { params: { id }, body }),
    remove: (id: string) => call(E.removeTicket, { params: { id } }),
  },
  business: {
    get: () => call(E.getBusiness, {}),
    update: (body: Body<typeof E.updateBusiness>) => call(E.updateBusiness, { body }),
    updateSettings: (body: Body<typeof E.updateSettings>) => call(E.updateSettings, { body }),
    onboarding: (body: Body<typeof E.onboarding>) => call(E.onboarding, { body }),
  },
  counters: {
    list: () => call(E.listCounters, {}),
    create: (body: Body<typeof E.createCounter>) => call(E.createCounter, { body }),
    update: (id: string, body: Body<typeof E.updateCounter>) => call(E.updateCounter, { params: { id }, body }),
    remove: (id: string) => call(E.deleteCounter, { params: { id } }),
  },
  staff: {
    list: () => call(E.listStaff, {}),
    invite: (body: Body<typeof E.inviteStaff>) => call(E.inviteStaff, { body }),
    update: (id: string, body: Body<typeof E.updateStaff>) => call(E.updateStaff, { params: { id }, body }),
    remove: (id: string) => call(E.removeStaff, { params: { id } }),
  },
  insights: {
    overview: (query: Query<typeof E.analyticsOverview> = {}) => call(E.analyticsOverview, { query }),
    display: (businessId: string, key: string) => call(E.display, { params: { businessId }, query: { key } }),
  },
  system: {
    health: () => call(E.health, {}),
  },
}

export type Api = typeof api
