import type { z } from "zod"

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE"
/**
 * Who may call an endpoint. `user`: any signed-in person, even without a business yet.
 * `staff`/`owner`: a member of a business (the services decide owner vs manager vs staff).
 * `display`: the TV display key. `public`: anyone, rate limited.
 * `internal`: scheduled jobs only, proven by the `x-job-secret` header; never in the browser's API client.
 */
export type Access = "public" | "user" | "staff" | "owner" | "display" | "internal"

type Schema = z.ZodTypeAny

/** One v1 endpoint: method, path with `:params`, who may call it, and its shapes. */
export interface Endpoint<
  P extends Schema | undefined = Schema | undefined,
  Q extends Schema | undefined = Schema | undefined,
  B extends Schema | undefined = Schema | undefined,
  R extends Schema = Schema,
> {
  method: HttpMethod
  path: `/v1/${string}`
  access: Access
  params?: P
  query?: Q
  body?: B
  response: R
}

export function endpoint<
  R extends Schema,
  P extends Schema | undefined = undefined,
  Q extends Schema | undefined = undefined,
  B extends Schema | undefined = undefined,
>(def: Endpoint<P, Q, B, R>): Endpoint<P, Q, B, R> {
  return def
}

/** The schema an endpoint defines for one part, or `never` when it has none. */
export type PartSchema<E extends Endpoint, K extends "params" | "query" | "body"> = Exclude<E[K], undefined>

type Field<K extends string, S> = [S] extends [never]
  ? { [key in K]?: never }
  : S extends Schema
    ? { [key in K]: z.input<S> }
    : never

/** What a caller passes: `{ params?, query?, body? }`, only the parts the endpoint defines. */
export type EndpointInput<E extends Endpoint> = Field<"params", PartSchema<E, "params">> &
  Field<"query", PartSchema<E, "query">> &
  Field<"body", PartSchema<E, "body">>

type ParsedField<K extends string, S> = [S] extends [never]
  ? { [key in K]?: undefined }
  : S extends Schema
    ? { [key in K]: z.output<S> }
    : never

/** What a server handler receives after validation. */
export type ParsedInput<E extends Endpoint> = ParsedField<"params", PartSchema<E, "params">> &
  ParsedField<"query", PartSchema<E, "query">> &
  ParsedField<"body", PartSchema<E, "body">>

export type EndpointResponse<E extends Endpoint> = z.output<E["response"]>

/** Fill `:name` placeholders in a path. */
export function buildPath(path: string, params: Record<string, string> = {}): string {
  return path.replace(/:([A-Za-z]+)/g, (_, name: string) => {
    const value = params[name]
    if (value === undefined) throw new Error(`Missing path param "${name}" for ${path}`)
    return encodeURIComponent(value)
  })
}

/** Match a concrete pathname against an endpoint path; returns the params or null. */
export function matchPath(path: string, pathname: string): Record<string, string> | null {
  const pattern = path.split("/")
  const actual = pathname.replace(/\/+$/, "").split("/")
  if (pattern.length !== actual.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < pattern.length; i++) {
    const p = pattern[i]!
    const a = actual[i]!
    if (p.startsWith(":")) params[p.slice(1)] = decodeURIComponent(a)
    else if (p !== a) return null
  }
  return params
}
