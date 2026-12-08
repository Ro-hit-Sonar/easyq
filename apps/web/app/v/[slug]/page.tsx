"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import type { PublicVenue } from "@easyq/contracts"
import { ArrowRight } from "lucide-react"
import { Cta, CustomerHeader, CustomerPage, FinePrint, Footer, StagePill, StatTile } from "@/components/customer/kit"
import { LoadingScreen, StateScreen } from "@/components/customer/state-screen"
import { api, isApiError } from "@/lib/api-client"
import { minutes, people } from "@/lib/customer-format"
import { cn } from "@/lib/utils"

/** Flow 1 · After QR scan: the venue and its services. */
export default function VenuePage() {
  const { slug } = useParams<{ slug: string }>()
  const [venue, setVenue] = useState<PublicVenue | null>(null)
  const [error, setError] = useState<"not_found" | "offline" | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { venue } = await api.public.getVenue(slug)
      setVenue(venue)
      setError(null)
      setPicked((p) => p ?? venue.queues.find((q) => q.isOpen && !q.isFull)?.slug ?? venue.queues[0]?.slug ?? null)
    } catch (e) {
      setError(isApiError(e) && e.code === "NOT_FOUND" ? "not_found" : "offline")
    }
  }, [slug])

  useEffect(() => {
    void load()
  }, [load])

  if (error === "not_found")
    return (
      <StateScreen
        tone="ended"
        icon="?"
        title="We can’t find this place"
        body="The link may be mistyped or the venue has moved. Scan the poster at the venue again."
      />
    )
  if (error === "offline" && !venue)
    return (
      <StateScreen
        tone="offline"
        icon="~"
        title="You’re offline"
        body="We couldn’t load this venue. Check your connection and try again."
        actions={<Cta tone="white" onClick={() => void load()}>Try again</Cta>}
      />
    )
  if (!venue) return <LoadingScreen />

  const selected = venue.queues.find((q) => q.slug === picked) ?? null

  return (
    <CustomerPage>
      <CustomerHeader
        right={
          <StagePill tone={venue.isOpen ? "open" : "closed"} dot={false}>
            {venue.isOpen ? "Open now" : "Closed"}
          </StagePill>
        }
      />

      <div className="h-[132px] rounded-[24px] bg-graphite bg-[radial-gradient(circle_at_80%_30%,#CDF83C_0,#CDF83C_18%,transparent_19%)]" aria-hidden="true" />

      <div className="flex flex-col gap-1">
        <h1 className="text-[1.875rem] font-medium leading-[1.15] tracking-[-0.01em]">{venue.name}</h1>
        {venue.welcomeMessage && <span className="text-[0.9375rem] text-slate">{venue.welcomeMessage}</span>}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <StatTile label="In the queue" value={people(venue.waitingCount)} />
        <StatTile label="Typical wait" value={selected ? minutes(selected.estimatedWaitMinutes) : "—"} />
      </div>

      {venue.queues.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-3.5 text-[0.9375rem] text-slate">
          {venue.name} hasn’t set up any services yet. Ask the staff how to join.
        </p>
      ) : (
        <div role="radiogroup" aria-label="Choose a service" className="flex flex-col gap-2">
          <span className="text-[0.875rem] font-semibold">Choose a service</span>
          {venue.queues.map((q) => {
            const on = q.slug === picked
            return (
              <button
                key={q.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(q.slug)}
                className={cn(
                  "flex h-[60px] items-center gap-3 rounded-2xl border-2 bg-white px-4 text-left",
                  on ? "border-ink" : "border-white",
                )}
              >
                <span
                  className={cn(
                    "h-[22px] w-[22px] shrink-0 rounded-full",
                    on ? "border-[6px] border-ink bg-lime" : "border-2 border-[#A0A3AA]",
                  )}
                />
                <span className={cn("text-base", on ? "font-semibold" : "font-medium")}>{q.name}</span>
                <span className="ml-auto text-caption text-slate">
                  {!q.isOpen ? "Closed" : q.isFull ? "Full" : `${q.waitingCount} waiting`}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <Footer>
        {selected && (
          <Link
            href={`/queue/${selected.slug}`}
            className="flex h-14 w-full items-center justify-between rounded-full bg-lime pl-6 pr-2.5 text-[1.0625rem] font-semibold hover:bg-lime/85"
          >
            Join the queue
            <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-ink text-white">
              <ArrowRight className="h-[18px] w-[18px]" />
            </span>
          </Link>
        )}
        <FinePrint>No app needed. Your ticket updates live on your phone.</FinePrint>
      </Footer>
    </CustomerPage>
  )
}
