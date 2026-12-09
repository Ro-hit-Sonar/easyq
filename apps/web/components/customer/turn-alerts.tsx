"use client"

import { useEffect, useState } from "react"
import type { PublicTicket } from "@easyq/contracts"
import { BellRing, Loader2, Share, SquarePlus, X } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ordinal } from "@/lib/customer-format"
import { alertPermission, alertSupport, type AlertSupport, enableTurnAlerts, registerServiceWorker } from "@/lib/push"
import { Cta } from "./kit"

const DISMISSED_KEY = "easyq.alerts.dismissed"
const onKey = (token: string) => `easyq.alerts.on.${token}`

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Private mode: the card just shows again next time.
  }
}

type State = "hidden" | "offer" | "install" | "working" | "on" | "blocked"

/**
 * "Alert me when it's my turn" on the waiting and almost screens. Asks for notification permission
 * from a tap, or on an iPhone outside a home-screen app explains how to add one first (iOS only
 * delivers web push there). Shows nothing when the business has alerts off.
 */
export function TurnAlertsCard({ ticket }: { ticket: PublicTicket }) {
  const [state, setState] = useState<State>("hidden")
  const [guide, setGuide] = useState(false)
  const { token, pushKey } = ticket

  useEffect(() => {
    if (!pushKey) return setState("hidden")
    const support: AlertSupport = alertSupport()
    if (support === "none") return setState("hidden")
    if (support === "ios_install") return setState(read(DISMISSED_KEY) ? "hidden" : "install")
    registerServiceWorker()
    const permission = alertPermission()
    if (permission === "denied") return setState("blocked")
    if (permission === "granted") {
      // Already allowed (another ticket, or before a rejoin): subscribe this ticket without asking.
      if (read(onKey(token))) return setState("on")
      setState("working")
      void enableTurnAlerts(token, pushKey).then((result) => {
        if (result === "on") write(onKey(token), "1")
        setState(result === "on" ? "on" : "offer")
      })
      return
    }
    setState(read(DISMISSED_KEY) ? "hidden" : "offer")
  }, [token, pushKey])

  const turnOn = async () => {
    if (!pushKey) return
    setState("working")
    const result = await enableTurnAlerts(token, pushKey)
    if (result === "on") write(onKey(token), "1")
    setState(result === "on" ? "on" : result === "denied" ? "blocked" : "offer")
  }
  const dismiss = () => {
    write(DISMISSED_KEY, "1")
    setState("hidden")
  }

  if (state === "hidden") return null

  if (state === "on")
    return (
      <p className="flex items-center gap-2.5 rounded-2xl bg-success px-4 py-3.5 text-[0.875rem] font-medium leading-snug" role="status">
        <BellRing className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        Turn alerts are on. We&apos;ll alert you when you&apos;re {ordinal(ticket.almostTurnPosition)} in line and when
        it&apos;s your turn, even with this page closed.
      </p>
    )

  if (state === "blocked")
    return (
      <p className="flex items-start gap-2.5 rounded-2xl bg-white px-4 py-3.5 text-[0.875rem] leading-snug text-slate">
        <BellRing className="mt-px h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        Alerts are blocked in your browser settings. Keep this page open and we&apos;ll chime when it&apos;s your turn.
      </p>
    )

  return (
    <section className="relative flex flex-col gap-3 rounded-card bg-white px-5 py-[18px]">
      <button
        type="button"
        onClick={dismiss}
        className="absolute right-3 top-3 rounded-full p-1.5 text-slate hover:bg-surface"
        aria-label="Not now"
      >
        <X className="h-4 w-4" />
      </button>
      <span className="flex items-center gap-2.5 pr-8">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-lime" aria-hidden="true">
          <BellRing className="h-[18px] w-[18px]" />
        </span>
        <span className="text-base font-semibold leading-tight">Get an alert when it&apos;s your turn</span>
      </span>
      <span className="text-[0.875rem] leading-snug text-slate">
        {state === "install"
          ? "On iPhone, alerts work once easyQ is on your Home Screen. It takes three taps."
          : `We'll alert you when you're ${ordinal(ticket.almostTurnPosition)} in line and when you're called, even with this page closed.`}
      </span>
      {state === "install" ? (
        <Cta tone="lime" size="md" onClick={() => setGuide(true)}>
          Show me how
        </Cta>
      ) : (
        <Cta tone="lime" size="md" onClick={() => void turnOn()} disabled={state === "working"}>
          {state === "working" && <Loader2 className="h-4 w-4 animate-spin" />}
          Alert me when it&apos;s my turn
        </Cta>
      )}
      <AddToHomeScreenGuide open={guide} onOpenChange={setGuide} />
    </section>
  )
}

/** The iOS "Add to Home Screen" steps. The home-screen app opens this ticket, where alerts can be turned on. */
function AddToHomeScreenGuide({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const steps = [
    { icon: <Share className="h-5 w-5" />, text: "Tap the Share button in Safari's toolbar." },
    { icon: <SquarePlus className="h-5 w-5" />, text: "Scroll down and tap “Add to Home Screen”, then Add." },
    { icon: <BellRing className="h-5 w-5" />, text: "Open easyQ from your Home Screen and tap “Alert me when it’s my turn”." },
  ]
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-[28px] px-5 pb-8 pt-6">
        <SheetHeader className="text-left">
          <SheetTitle className="text-[1.375rem] font-semibold">Add easyQ to your Home Screen</SheetTitle>
          <SheetDescription>Your place in line stays the same. The Home Screen app opens this ticket.</SheetDescription>
        </SheetHeader>
        <ol className="mt-5 flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3.5 text-[0.9375rem] leading-snug">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-lime" aria-hidden="true">
                {step.icon}
              </span>
              <span>
                <span className="font-semibold">{i + 1}. </span>
                {step.text}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[0.8125rem] text-slate">Until then, keep this page open and we&apos;ll chime when it&apos;s your turn.</p>
      </SheetContent>
    </Sheet>
  )
}
