import { api } from "./api-client"

/**
 * Web push in the browser: the service worker (public/sw.js), the permission prompt and the
 * subscription, which goes to the API like everything else. The server decides what to send.
 */

/** What this browser can do: push here, push after "Add to Home Screen" (iPhone), or neither. */
export type AlertSupport = "push" | "ios_install" | "none"

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)

const isStandalone = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia("(display-mode: standalone)").matches

export function alertSupport(): AlertSupport {
  if (typeof window === "undefined") return "none"
  const canPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
  // iPhone and iPad only offer web push to a page opened from the home screen.
  if (isIos() && !isStandalone()) return "ios_install"
  return canPush ? "push" : "none"
}

export const alertPermission = (): NotificationPermission =>
  typeof Notification === "undefined" ? "denied" : Notification.permission

/** Registers the service worker early, so a later tap can subscribe straight away. */
export function registerServiceWorker(): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  navigator.serviceWorker.register("/sw.js").catch(() => {})
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(padded)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array) =>
  !!a && a.byteLength === b.byteLength && new Uint8Array(a).every((v, i) => v === b[i])

/**
 * Asks for permission (call it from a tap: iPhone requires that), subscribes this browser and
 * sends the subscription to the API for this ticket. With permission already granted it
 * needs no tap, which is how a rejoined ticket picks alerts up again.
 */
export async function enableTurnAlerts(token: string, publicKey: string): Promise<"on" | "denied" | "failed"> {
  try {
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission()
    if (permission !== "granted") return "denied"
    registerServiceWorker()
    const registration = await navigator.serviceWorker.ready
    const key = keyBytes(publicKey)
    let subscription = await registration.pushManager.getSubscription()
    if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
      await subscription.unsubscribe()
      subscription = null
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    const json = subscription.toJSON()
    if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return "failed"
    await api.public.subscribePush(token, { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } })
    return "on"
  } catch {
    return "failed"
  }
}
