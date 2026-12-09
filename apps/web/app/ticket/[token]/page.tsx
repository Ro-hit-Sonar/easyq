"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import type { PublicTicket } from "@easyq/contracts"
import { Check } from "lucide-react"
import { Cta } from "@/components/customer/kit"
import { LoadingScreen, StateScreen } from "@/components/customer/state-screen"
import {
  AlmostScreen,
  CheckedInScreen,
  FeedbackScreen,
  MissedScreen,
  WaitingScreen,
  YourTurnScreen,
} from "@/components/customer/ticket-screens"
import { useTicketLive } from "@/hooks/use-ticket-live"
import { useTurnAlerts } from "@/hooks/use-turn-alerts"
import { useToast } from "@/hooks/use-toast"
import { api, errorMessage, isApiError } from "@/lib/api-client"
import { forgetTicket, rememberTicket } from "@/lib/ticket-storage"

/**
 * The customer's ticket: one page that shows whichever screen the ticket's
 * `stage` (computed in core) calls for, and follows it live.
 */
export default function TicketPage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const { toast } = useToast()
  const { ticket, connection, refresh, replace } = useTicketLive(token)
  // Choices that only change this screen, not the ticket.
  const [leftForToday, setLeftForToday] = useState(false)
  const [skippedFeedback, setSkippedFeedback] = useState(false)
  // Chime, vibrate and flash the tab title on "almost" and "your turn".
  useTurnAlerts(ticket)

  // Keep this browser's "my ticket for this queue" pointer in step with the ticket.
  useEffect(() => {
    if (!ticket) return
    if (ticket.replacedByToken) {
      router.replace(`/ticket/${ticket.replacedByToken}`)
      return
    }
    const finished = ticket.stage === "left" || (ticket.stage === "served" && ticket.feedbackGiven) || leftForToday
    if (finished) forgetTicket(ticket.queueSlug, ticket.token)
    else rememberTicket(ticket.queueSlug, ticket.token)
  }, [ticket, router, leftForToday])

  /** Runs a ticket action and shows its result, or a toast if it failed. */
  const act = (fn: () => Promise<{ ticket: PublicTicket }>) => async () => {
    try {
      const { ticket: next } = await fn()
      replace(next)
    } catch (error) {
      toast({ title: "That didn’t work", description: errorMessage(error), variant: "destructive" })
      await refresh()
    }
  }

  const leave = act(() => api.public.leave(token))
  const checkIn = act(() => api.public.checkIn(token))
  const moveBack = act(() => api.public.moveBack(token))
  const rejoin = async () => {
    try {
      const { ticket: next } = await api.public.rejoin(token)
      if (ticket) rememberTicket(ticket.queueSlug, next.token)
      router.replace(`/ticket/${next.token}`)
    } catch (error) {
      const closed = isApiError(error) && (error.code === "QUEUE_CLOSED" || error.code === "QUEUE_FULL")
      toast({
        title: closed ? "Can’t rejoin right now" : "That didn’t work",
        description: errorMessage(error),
        variant: "destructive",
      })
      await refresh()
    }
  }
  const sendFeedback = async (feedback: { rating: number; tags: string[]; comment?: string }) => {
    try {
      await api.public.sendFeedback(token, feedback)
    } catch (error) {
      // Already rated (another tab): fall through to the thank-you screen.
      if (!isApiError(error) || error.code !== "CONFLICT") {
        toast({ title: "Couldn’t send feedback", description: errorMessage(error), variant: "destructive" })
        return
      }
    }
    await refresh()
  }

  const share = async () => {
    if (!ticket) return
    // Share the join link, never the ticket link: the token is the customer's secret.
    const url = `${window.location.origin}/queue/${ticket.queueSlug}`
    try {
      if (navigator.share) await navigator.share({ title: `${ticket.queueName} · ${ticket.businessName}`, url })
      else {
        await navigator.clipboard.writeText(url)
        toast({ title: "Link copied", description: "Share it with whoever is coming with you." })
      }
    } catch {
      // Share sheet dismissed.
    }
  }

  if (connection === "loading") return <LoadingScreen label="Loading your ticket…" />

  if (connection === "not_found")
    return (
      <StateScreen
        tone="ended"
        icon="?"
        title="This ticket has ended"
        body="It was served or cancelled. Scan the poster at the venue to join again."
        actions={
          <Cta tone="white" asChild>
            <Link href="/">Go to easyQ</Link>
          </Cta>
        }
      />
    )

  if (connection === "offline" || !ticket)
    return (
      <StateScreen
        tone="offline"
        icon="~"
        title="You’re offline"
        body={
          ticket
            ? `You’re still in line as ${ticket.displayNumber}. This page catches up as soon as you’re back online.`
            : "We couldn’t load your ticket. If you joined, you’re still in line."
        }
        actions={
          <Cta tone="white" onClick={() => void refresh()}>
            Try again
          </Cta>
        }
      />
    )

  const joinAgain = (label: string) => (
    <Cta tone="white" asChild>
      <Link href={`/v/${ticket.venueSlug}`}>{label}</Link>
    </Cta>
  )

  if (ticket.replacedByToken) return <LoadingScreen label="Opening your new ticket…" />

  switch (ticket.stage) {
    case "waiting":
      return <WaitingScreen ticket={ticket} onLeave={leave} onShare={() => void share()} />
    case "almost":
      return <AlmostScreen ticket={ticket} onLeave={leave} onMoveBack={moveBack} />
    case "your_turn":
      return <YourTurnScreen ticket={ticket} onCheckIn={checkIn} />
    case "checked_in":
      return <CheckedInScreen ticket={ticket} />
    case "missed":
      if (leftForToday)
        return (
          <StateScreen
            tone="closed"
            icon="z"
            title="See you next time"
            body={`${ticket.displayNumber} is closed. Scan the poster at ${ticket.businessName} whenever you want to queue again.`}
            actions={joinAgain("See services")}
          />
        )
      return (
        <MissedScreen
          ticket={ticket}
          onRejoin={rejoin}
          onLeaveForToday={() => setLeftForToday(true)}
        />
      )
    case "served":
      if (!ticket.feedbackGiven && !skippedFeedback)
        return <FeedbackScreen ticket={ticket} onSend={sendFeedback} onSkip={() => setSkippedFeedback(true)} />
      return (
        <StateScreen
          tone="done"
          icon={<Check className="h-7 w-7" />}
          title="Thanks for visiting"
          body={`${ticket.displayNumber} has been served at ${ticket.businessName}. You can close this page.`}
          actions={joinAgain("Join another queue")}
        />
      )
    case "left":
      return (
        <StateScreen
          tone="ended"
          icon="?"
          title="This ticket has ended"
          body={`You left the ${ticket.queueName} queue as ${ticket.displayNumber}. You can join again any time it’s open.`}
          actions={
            <Cta tone="lime" asChild>
              <Link href={`/queue/${ticket.queueSlug}`}>Join again</Link>
            </Cta>
          }
        />
      )
  }
}
