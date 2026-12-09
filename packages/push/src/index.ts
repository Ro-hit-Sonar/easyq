import type { PushMessage, PushSender, PushSubscriptionRecord } from "@easyq/core"
import webpush from "web-push"

export interface VapidKeys {
  publicKey: string
  privateKey: string
  /** Contact for push services: "mailto:you@example.com" or an https URL. */
  subject: string
}

/** The subset of the web-push library the sender uses, so tests can swap it. */
export interface WebPushClient {
  sendNotification: (
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options: { vapidDetails: VapidKeys; TTL: number; urgency: "high" },
  ) => Promise<unknown>
}

/** Alerts are useless once the moment has passed: push services drop them after 10 minutes. */
const TTL_SECONDS = 600

/**
 * Sends turn alerts with the web-push library (VAPID). A 404 or 410 from the push service means
 * the browser unsubscribed: the caller deletes the subscription. Other failures throw.
 * Nothing here is Next-specific, so NestJS reuses it.
 */
export function createWebPushSender(keys: VapidKeys, client: WebPushClient = webpush): PushSender {
  return {
    publicKey: keys.publicKey,
    async send(sub: Pick<PushSubscriptionRecord, "endpoint" | "p256dh" | "auth">, message: PushMessage) {
      try {
        await client.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(message),
          { vapidDetails: keys, TTL: TTL_SECONDS, urgency: "high" },
        )
        return "sent"
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) return "gone"
        throw error
      }
    },
  }
}

/** Keys from env, or null when any is missing (the app then sends no push). */
export function vapidFromEnv(env: Record<string, string | undefined>): VapidKeys | null {
  const publicKey = env.VAPID_PUBLIC_KEY
  const privateKey = env.VAPID_PRIVATE_KEY
  const subject = env.VAPID_SUBJECT
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null
}
