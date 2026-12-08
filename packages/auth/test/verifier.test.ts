import { describe, expect, it } from "vitest"
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose"
import { bearerToken, createSupabaseVerifier } from "../src"

const URL_ = "https://project.supabase.co"

async function fixture() {
  const { publicKey, privateKey } = await generateKeyPair("ES256")
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "ES256" }
  const verifier = createSupabaseVerifier({ supabaseUrl: URL_, keys: createLocalJWKSet({ keys: [jwk] }) })
  const sign = (claims: Record<string, unknown>, opts: { iss?: string; aud?: string; exp?: string; key?: CryptoKey } = {}) =>
    new SignJWT({ email: "Neha@CityClinic.in", user_metadata: { full_name: "Neha Arora" }, ...claims })
      .setProtectedHeader({ alg: "ES256", kid: "k1" })
      .setSubject("user-1")
      .setIssuer(opts.iss ?? `${URL_}/auth/v1`)
      .setAudience(opts.aud ?? "authenticated")
      .setIssuedAt()
      .setExpirationTime(opts.exp ?? "1h")
      .sign(opts.key ?? privateKey)
  return { verifier, sign }
}

describe("createSupabaseVerifier", () => {
  it("accepts a valid access token and returns the identity", async () => {
    const { verifier, sign } = await fixture()
    expect(await verifier.verify(await sign({}))).toEqual({ userId: "user-1", email: "neha@cityclinic.in", name: "Neha Arora" })
  })

  it("rejects expired, wrong issuer, wrong audience, forged and garbage tokens", async () => {
    const { verifier, sign } = await fixture()
    const other = await generateKeyPair("ES256")
    expect(await verifier.verify(await sign({}, { exp: "-1m" }))).toBeNull()
    expect(await verifier.verify(await sign({}, { iss: "https://evil.supabase.co/auth/v1" }))).toBeNull()
    expect(await verifier.verify(await sign({}, { aud: "anon" }))).toBeNull()
    expect(await verifier.verify(await sign({}, { key: other.privateKey }))).toBeNull()
    expect(await verifier.verify("not-a-jwt")).toBeNull()
    expect(await verifier.verify("")).toBeNull()
  })

  it("reads the bearer token from the Authorization header", () => {
    expect(bearerToken("Bearer abc.def")).toBe("abc.def")
    expect(bearerToken("bearer  xyz ")).toBe("xyz")
    expect(bearerToken("Basic abc")).toBeNull()
    expect(bearerToken(null)).toBeNull()
  })
})
