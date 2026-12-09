import { describe, expect, it } from "vitest"
import { createDemoSignIn, ensurePasswordUser } from "../src"

/** A fake Supabase Auth that knows one account. */
function fakeAuth(known: { email: string; password: string; id: string }) {
  const calls: string[] = []
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push(String(url))
    expect((init.headers as Record<string, string>).apikey).toBe("pk")
    const body = JSON.parse(String(init.body)) as { email: string; password: string }
    if (String(url).endsWith("/token?grant_type=password")) {
      return body.email === known.email && body.password === known.password
        ? Response.json({ access_token: "at", refresh_token: "rt", user: { id: known.id } })
        : Response.json({ error_description: "Invalid login credentials" }, { status: 400 })
    }
    return Response.json({ access_token: "at2", refresh_token: "rt2", user: { id: "new-user" } })
  }) as typeof globalThis.fetch
  return { fetch, calls }
}

const base = { supabaseUrl: "https://p.supabase.co/", publishableKey: "pk" }

describe("demo sign-in", () => {
  it("signs in a configured role and refuses the rest", async () => {
    const { fetch, calls } = fakeAuth({ email: "o@x.in", password: "pw", id: "u1" })
    const demo = createDemoSignIn({ ...base, fetch, accounts: { owner: { email: "o@x.in", password: "pw" } } })
    expect(await demo.signIn("owner")).toEqual({ accessToken: "at", refreshToken: "rt" })
    expect(await demo.signIn("staff")).toBeNull()
    expect(calls).toEqual(["https://p.supabase.co/auth/v1/token?grant_type=password"])
  })

  it("returns null when the password no longer works", async () => {
    const { fetch } = fakeAuth({ email: "o@x.in", password: "changed", id: "u1" })
    const demo = createDemoSignIn({ ...base, fetch, accounts: { owner: { email: "o@x.in", password: "pw" } } })
    expect(await demo.signIn("owner")).toBeNull()
  })

  it("finds an existing login or signs one up", async () => {
    const { fetch } = fakeAuth({ email: "o@x.in", password: "pw", id: "u1" })
    expect(await ensurePasswordUser({ ...base, fetch }, { email: "o@x.in", password: "pw", name: "O" })).toBe("u1")
    expect(await ensurePasswordUser({ ...base, fetch }, { email: "s@x.in", password: "pw", name: "S" })).toBe("new-user")
  })
})
