import { describe, expect, it } from "vitest"
import { buildPath, endpoints, ErrorResponse, matchPath } from "../src"

describe("v1 endpoints", () => {
  const list = Object.entries(endpoints)

  it("every endpoint lives under /v1 and has a response schema", () => {
    for (const [name, e] of list) {
      expect(e.path, name).toMatch(/^\/v1\//)
      expect(e.response, name).toBeDefined()
    }
  })

  it("method + path pairs are unique", () => {
    const keys = list.map(([, e]) => `${e.method} ${e.path}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it("every :param in a path is declared in the params schema", () => {
    for (const [name, e] of list) {
      const names = [...e.path.matchAll(/:([A-Za-z]+)/g)].map((m) => m[1])
      if (names.length === 0) continue
      const shape = (e as { params?: { shape: Record<string, unknown> } }).params?.shape
      expect(shape, name).toBeDefined()
      for (const p of names) expect(Object.keys(shape!), name).toContain(p)
    }
  })

  it("builds and matches paths", () => {
    const path = buildPath(endpoints.getTicket.path, { token: "a b" })
    expect(path).toBe("/v1/public/tickets/a%20b")
    expect(matchPath(endpoints.getTicket.path, path)).toEqual({ token: "a b" })
    expect(matchPath(endpoints.getTicket.path, "/v1/public/tickets")).toBeNull()
  })

  it("error shape", () => {
    expect(ErrorResponse.safeParse({ error: { code: "NOT_FOUND", message: "x" } }).success).toBe(true)
  })
})
