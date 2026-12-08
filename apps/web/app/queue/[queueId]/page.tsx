"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import type { PublicQueue } from "@easyq/contracts"
import { Loader2 } from "lucide-react"
import { Cta, CustomerHeader, CustomerNote, CustomerPage, FinePrint, Footer } from "@/components/customer/kit"
import { LoadingScreen, StateScreen } from "@/components/customer/state-screen"
import { api, errorMessage, isApiError } from "@/lib/api-client"
import { minutes, ordinal, whenOpens } from "@/lib/customer-format"
import { readTicketToken, rememberTicket } from "@/lib/ticket-storage"

/**
 * Flow 2 · Join the queue, plus the queue-closed and queue-full screens.
 * The route segment is the queue's slug (old demo ids are kept as slugs).
 * A browser that already holds a live ticket for this queue goes straight to it.
 */
export default function JoinPage() {
  const { queueId: slug } = useParams<{ queueId: string }>()
  const router = useRouter()
  const [queue, setQueue] = useState<PublicQueue | null>(null)
  const [error, setError] = useState<"not_found" | "offline" | null>(null)
  const [name, setName] = useState("")
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { queue } = await api.public.getQueue(slug)
      setQueue(queue)
      setError(null)
    } catch (e) {
      setError(isApiError(e) && e.code === "NOT_FOUND" ? "not_found" : "offline")
    }
  }, [slug])

  useEffect(() => {
    const token = readTicketToken(slug)
    if (!token) {
      void load()
      return
    }
    // Back to an open ticket, if this browser still has one.
    api.public
      .getTicket(token)
      .then(({ ticket }) => {
        const open = ticket.stage !== "left" && ticket.replacedByToken === null && !(ticket.stage === "served" && ticket.feedbackGiven)
        if (open) router.replace(`/ticket/${token}`)
        else void load()
      })
      .catch(() => void load())
  }, [slug, load, router])

  const join = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!queue || !name.trim() || joining) return
    setJoining(true)
    setJoinError(null)
    try {
      const { ticket } = await api.public.joinQueue(queue.id, { name: name.trim() })
      rememberTicket(slug, ticket.token)
      router.push(`/ticket/${ticket.token}`)
    } catch (err) {
      if (isApiError(err) && (err.code === "QUEUE_CLOSED" || err.code === "QUEUE_FULL")) await load()
      else setJoinError(errorMessage(err))
      setJoining(false)
    }
  }

  if (error === "not_found")
    return (
      <StateScreen
        tone="ended"
        icon="?"
        title="This queue doesn’t exist"
        body="It may have been removed. Scan the poster at the venue to see today’s services."
      />
    )
  if (error === "offline" && !queue)
    return (
      <StateScreen
        tone="offline"
        icon="~"
        title="You’re offline"
        body="We couldn’t load the queue. Check your connection and try again."
        actions={<Cta tone="white" onClick={() => void load()}>Try again</Cta>}
      />
    )
  if (!queue) return <LoadingScreen />

  const venueHref = `/v/${queue.venueSlug}`

  if (!queue.isOpen)
    return (
      <StateScreen
        tone="closed"
        icon="z"
        backHref={venueHref}
        title={`${queue.businessName} is closed right now`}
        body={
          queue.opensAt
            ? `${queue.name} opens again ${whenOpens(queue.opensAt)}.`
            : `${queue.name} isn’t taking new people at the moment. Please check back later.`
        }
        actions={
          <>
            <Cta tone="ink" onClick={() => void load()}>Check again</Cta>
            <Link href={venueHref} className="p-2 text-[0.9375rem] font-semibold underline underline-offset-4">
              See other services
            </Link>
          </>
        }
      />
    )

  if (queue.isFull)
    return (
      <StateScreen
        tone="full"
        icon="!"
        backHref={venueHref}
        title="The queue is full for today"
        body="Too many people are already waiting. Try another service or come back later."
        actions={
          <Cta tone="lime" asChild>
            <Link href={venueHref}>See other services</Link>
          </Cta>
        }
      />
    )

  return (
    <CustomerPage className="gap-5">
      <CustomerHeader backHref={venueHref} right={<span className="text-[0.875rem] text-slate">{queue.businessName}</span>} />

      <div className="flex flex-col gap-1.5">
        <h1 className="text-[1.875rem] font-medium leading-[1.15] tracking-[-0.01em]">Join the queue</h1>
        <span className="text-[0.9375rem] text-slate">{queue.name}</span>
      </div>

      <form id="join" onSubmit={join} className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="text-[0.875rem] font-semibold">Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            autoComplete="name"
            placeholder="e.g. Aarav Kapoor"
            className="h-[54px] rounded-field border-2 border-transparent bg-white px-4 text-base outline-none placeholder:text-[#8A8E96] focus:border-indigo"
          />
          <span className="text-caption text-slate">Staff call this name at the counter.</span>
        </label>

        <CustomerNote>
          You’ll be {ordinal(queue.waitingCount + 1)} in line,{" "}
          {queue.estimatedWaitMinutes < 1 ? "next up" : `about ${minutes(queue.estimatedWaitMinutes)} from now`}.
        </CustomerNote>

        {joinError && (
          <p role="alert" className="rounded-2xl bg-error px-4 py-3.5 text-[0.875rem] text-[#8A2418]">
            {joinError}
          </p>
        )}
      </form>

      <Footer>
        <Cta tone="lime" type="submit" form="join" disabled={joining || !name.trim()}>
          {joining && <Loader2 className="h-4 w-4 animate-spin" />}
          Get my ticket
        </Cta>
        <FinePrint>No sign-up. Leave whenever you like.</FinePrint>
      </Footer>
    </CustomerPage>
  )
}

