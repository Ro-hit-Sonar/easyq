import type { RealtimeChannel } from "@supabase/supabase-js"
import { supabase } from "./supabase"

/**
 * Live "something changed" signals from Supabase Realtime. A database trigger broadcasts an
 * empty `changed` message on `queue:<id>` and `business:<id>` whenever tickets, queues or
 * counters change; the page then re-fetches through the API client. No data ever arrives
 * this way, so the same pages work unchanged when the API moves to NestJS.
 */

export type SignalStatus = "joined" | "failed"

export const queueTopic = (queueId: string) => `queue:${queueId}`
export const businessTopic = (businessId: string) => `business:${businessId}`

/**
 * Joins one private channel per topic. `onStatus` reports "joined" once every channel is in and
 * "failed" if any channel errors (the caller then polls faster). Returns the unsubscribe
 * function, or null when Supabase isn't configured.
 */
export function subscribeToSignals(
  topics: string[],
  onSignal: () => void,
  onStatus: (status: SignalStatus) => void,
): (() => void) | null {
  const client = supabase()
  if (!client || topics.length === 0) return null

  let closed = false
  const channels: RealtimeChannel[] = []
  const joined = new Set<string>()

  // Private channels check the realtime.messages policies with the caller's token
  // (the signed-in staff member's JWT, or the anonymous key for customers).
  void client.realtime.setAuth().then(() => {
    if (closed) return
    for (const topic of topics) {
      const channel = client
        .channel(topic, { config: { private: true } })
        .on("broadcast", { event: "changed" }, () => onSignal())
        .subscribe((status) => {
          if (closed) return
          if (status === "SUBSCRIBED") {
            joined.add(topic)
            if (joined.size === topics.length) onStatus("joined")
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            joined.delete(topic)
            onStatus("failed")
          }
        })
      channels.push(channel)
    }
  })

  return () => {
    closed = true
    for (const channel of channels) void client.removeChannel(channel)
  }
}
