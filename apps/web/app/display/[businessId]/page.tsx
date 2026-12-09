"use client"

import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import type { DisplayView } from "@easyq/contracts"
import { EasyQMark } from "@/components/easyq-logo"
import { useLive } from "@/hooks/use-live"
import { useOrigin, useQr } from "@/hooks/use-qr"
import { api } from "@/lib/api-client"
import { queueTopic } from "@/lib/realtime"
import { cn } from "@/lib/utils"

/** A call newer than this gets the lime "Just called" card. */
const JUST_CALLED_MS = 60_000

/** The TV in the waiting area (Display frame, 1920×1080). Numbers only, never names. */
export default function DisplayPage() {
  const { businessId } = useParams<{ businessId: string }>()
  const key = useSearchParams().get("key") ?? ""
  // Each queue's realtime channel triggers a re-fetch; anyone may listen (the message is empty).
  const [topics, setTopics] = useState<string[]>([])
  const { data, connection, errorCode } = useLive(
    () => api.insights.display(businessId, key).then((r) => r.display),
    5_000,
    [businessId, key],
    topics,
  )
  const queueIds = data?.queues.map((q) => q.id).join(",") ?? ""
  useEffect(() => setTopics(queueIds ? queueIds.split(",").map(queueTopic) : []), [queueIds])

  if (!data) {
    const bad = errorCode === "UNAUTHORIZED" || errorCode === "VALIDATION" || errorCode === "NOT_FOUND"
    return (
      <Screen>
        <div className="m-auto flex max-w-[900px] flex-col items-center gap-6 text-center">
          <EasyQMark className="h-16 w-16 text-white" dot="lime" />
          <p className="text-[clamp(28px,3vw,56px)] font-semibold">
            {connection === "loading" ? "Loading the display…" : bad ? "This display link is out of date" : "Can’t reach easyQ"}
          </p>
          {connection !== "loading" && (
            <p className="text-[clamp(18px,1.5vw,28px)] text-[#B9BDC7]">
              {bad ? "Copy the TV display link again from Settings in the dashboard." : "Retrying every few seconds."}
            </p>
          )}
        </div>
      </Screen>
    )
  }
  return <Board view={data} stale={connection === "offline"} />
}

function Screen({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col gap-9 bg-ink px-[clamp(20px,3vw,56px)] py-[clamp(20px,2.5vw,48px)] text-white">{children}</div>
}

function useClock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

function Board({ view, stale }: { view: DisplayView; stale: boolean }) {
  const now = useClock()
  const origin = useOrigin()
  const joinUrl = origin ? `${origin}/v/${view.venueSlug}` : null
  const qr = useQr(joinUrl, 360)
  const [first, ...rest] = view.nowServing
  const fresh = first && now ? now.getTime() - new Date(first.calledAt).getTime() < JUST_CALLED_MS : false

  return (
    <Screen>
      <header className="flex items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <EasyQMark className="h-[52px] w-[52px] shrink-0 text-white" dot="lime" />
          <div>
            <p className="text-[clamp(24px,2.1vw,40px)] font-semibold tracking-[-0.02em]">{view.businessName}</p>
            <p className="text-[clamp(14px,1.15vw,22px)] text-[#B9BDC7]">{view.queues.filter((q) => q.isOpen).map((q) => q.name).join(" · ") || "All queues closed"}</p>
          </div>
        </div>
        <span className="text-[clamp(32px,2.9vw,56px)] font-medium tabular-nums">
          {now?.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) ?? ""}
        </span>
      </header>

      <div className="grid flex-1 gap-7 lg:grid-cols-[2.2fr_1fr]">
        <section className="flex flex-col gap-5">
          <h2 className="text-[clamp(18px,1.5vw,28px)] font-semibold text-[#B9BDC7]">Now serving</h2>
          {view.nowServing.length === 0 ? (
            <p className="flex flex-1 items-center justify-center rounded-[36px] bg-graphite text-[clamp(24px,2.5vw,48px)] text-[#B9BDC7]">
              We’ll call the next number shortly
            </p>
          ) : (
            <div className="grid flex-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-live="polite">
              {[first!, ...rest].slice(0, 6).map((n, i) => {
                const lead = i === 0
                return (
                  <article
                    key={`${n.displayNumber}-${n.calledAt}`}
                    className={cn("flex min-h-[240px] flex-col gap-3.5 rounded-[36px] p-[clamp(20px,1.9vw,36px)]", lead ? "bg-lime text-ink" : "bg-graphite")}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[clamp(20px,1.8vw,34px)] font-semibold">{n.counterName ?? "Go to the counter"}</span>
                      {lead && fresh && <span className="shrink-0 rounded-full bg-ink px-[18px] py-2 text-[clamp(14px,1.05vw,20px)] font-semibold text-lime">Just called</span>}
                    </div>
                    <span
                      className={cn(
                        "mt-auto font-semibold leading-[0.85] tracking-[-0.05em]",
                        lead ? "text-[clamp(72px,9.9vw,190px)]" : "text-[clamp(56px,7.8vw,150px)] text-lime",
                      )}
                    >
                      {n.displayNumber}
                    </span>
                    <span className={cn("text-[clamp(16px,1.35vw,26px)]", !lead && "text-[#B9BDC7]")}>{n.queueName}</span>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-[clamp(18px,1.5vw,28px)] font-semibold text-[#B9BDC7]">Up next</h2>
          <ol className="rounded-[36px] bg-graphite px-7 py-4">
            {view.upNext.length === 0 && <li className="py-3.5 text-[clamp(18px,1.2vw,22px)] text-[#B9BDC7]">Nobody waiting</li>}
            {view.upNext.slice(0, 5).map((n) => (
              <li key={n.displayNumber} className="flex items-baseline justify-between gap-4 border-b border-[#2E3139] py-3.5 last:border-b-0">
                <span className="text-[clamp(26px,2.1vw,40px)] font-semibold">{n.displayNumber}</span>
                <span className="truncate text-[clamp(14px,1.15vw,22px)] font-medium text-[#B9BDC7]">{n.queueName}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-1 items-center gap-6 rounded-[36px] bg-white p-7 text-ink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {qr ? <img src={qr} alt="QR code to join the queue" className="w-[clamp(110px,8.9vw,170px)] shrink-0" /> : <span className="aspect-square w-[clamp(110px,8.9vw,170px)] shrink-0 bg-surface" />}
            <div className="min-w-0">
              <p className="text-[clamp(22px,1.7vw,32px)] font-semibold leading-tight">Join from your phone</p>
              <p className="break-all text-[clamp(14px,1.05vw,20px)] text-slate">Scan or visit {joinUrl?.replace(/^https?:\/\//, "")}</p>
            </div>
          </div>
        </section>
      </div>

      <footer className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 rounded-full bg-graphite px-8 py-3 text-[clamp(16px,1.25vw,24px)]">
        <span>{stale ? "Reconnecting… numbers may be a moment behind." : "Please have your ticket number ready when called."}</span>
        {view.averageWaitMinutes !== null && <span className="font-semibold text-lime">Average wait today: {view.averageWaitMinutes} min</span>}
      </footer>
    </Screen>
  )
}
