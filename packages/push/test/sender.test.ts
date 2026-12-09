import { describe, expect, it } from "vitest"
import webpush from "web-push"
import { createWebPushSender, vapidFromEnv, type WebPushClient } from "../src"

const keys = { publicKey: "pub", privateKey: "priv", subject: "mailto:alerts@example.com" }
const sub = { endpoint: "https://push.example.com/1", p256dh: "p", auth: "a" }
const message = { title: "It's your turn · A-31", body: "Please go to Counter 2.", url: "/ticket/tok", tag: "t-1" }

const failing = (statusCode: number): WebPushClient => ({
  sendNotification: async () => {
    throw Object.assign(new Error("push failed"), { statusCode })
  },
})

describe("createWebPushSender", () => {
  it("sends the message as JSON with the VAPID keys and a short TTL", async () => {
    const calls: unknown[][] = []
    const sender = createWebPushSender(keys, { sendNotification: async (...args) => void calls.push(args) })
    expect(await sender.send(sub, message)).toBe("sent")
    expect(calls[0]).toEqual([
      { endpoint: sub.endpoint, keys: { p256dh: "p", auth: "a" } },
      JSON.stringify(message),
      { vapidDetails: keys, TTL: 600, urgency: "high" },
    ])
    expect(sender.publicKey).toBe("pub")
  })

  it("reports gone for 404 and 410, and throws anything else", async () => {
    expect(await createWebPushSender(keys, failing(410)).send(sub, message)).toBe("gone")
    expect(await createWebPushSender(keys, failing(404)).send(sub, message)).toBe("gone")
    await expect(createWebPushSender(keys, failing(500)).send(sub, message)).rejects.toThrow("push failed")
  })

  it("encrypts a real payload with generated keys (library wiring)", async () => {
    const vapid = webpush.generateVAPIDKeys()
    // A browser-side key pair stands in for a real subscription; the library encrypts without a network call.
    const { publicKey: p256dh } = webpush.generateVAPIDKeys()
    const request = webpush.generateRequestDetails(
      { endpoint: "https://push.example.com/x", keys: { p256dh, auth: "AAAAAAAAAAAAAAAAAAAAAA" } },
      JSON.stringify(message),
      { vapidDetails: { ...vapid, subject: "mailto:alerts@example.com" }, TTL: 600 },
    )
    expect(request.headers.Authorization).toMatch(/^vapid t=/)
    expect(request.body).toBeInstanceOf(Buffer)
  })
})

describe("vapidFromEnv", () => {
  it("needs all three variables", () => {
    expect(vapidFromEnv({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b", VAPID_SUBJECT: "mailto:x@y.z" })).toEqual({
      publicKey: "a",
      privateKey: "b",
      subject: "mailto:x@y.z",
    })
    expect(vapidFromEnv({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b" })).toBeNull()
  })
})
