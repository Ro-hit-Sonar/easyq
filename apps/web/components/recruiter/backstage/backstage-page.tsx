"use client"

import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { railState } from "../journey"
import { Finale } from "./finale"
import { Intro } from "./intro"
import { JourneyBar } from "./journey-bar"
import { s } from "./parts"
import { StopBackend } from "./stop-backend"
import { StopDecisions } from "./stop-decisions"
import { StopDeploy } from "./stop-deploy"
import { StopDesign } from "./stop-design"
import { StopFrontend } from "./stop-frontend"
import { StopProblem } from "./stop-problem"
import { StopTesting } from "./stop-testing"
import { useJourneyScroll } from "./use-journey-scroll"

/**
 * Recruiter mode, stage 3: the dark "backstage" page. The visitor is ticket
 * R-01 and each section is a stop; the sticky bar shows which one is being
 * served as they scroll. Fades in over the portal transition's dark end.
 */
export function BackstagePage() {
  const router = useRouter()
  const { rootRef, state, go } = useJourneyScroll()
  const { live, active, done, maxRev, finOn } = state
  const rail = railState(state)
  const exit = () => router.push("/")

  /** Reveal (on), served and current classes for stop i, as on the board. */
  const sec = (i: number) =>
    cn(s.sec, (!live || i <= maxRev) && s.on, (done || i < active) && s.served, i === active && !done && s.current)

  return (
    <div
      ref={rootRef}
      className={cn(
        s.rm,
        s.scope,
        s.pageIn,
        live && s.live,
        "box-border flex min-h-screen flex-col bg-ink bg-[radial-gradient(rgba(143,152,227,0.12)_1px,transparent_1.5px)] bg-[length:28px_28px] font-sans leading-[normal] text-white"
      )}
    >
      <JourneyBar rail={rail} onGo={go} onExit={exit} />
      <main className="flex flex-col">
        <Intro />
        <StopProblem cls={sec(0)} onNext={() => go(1)} />
        <StopDesign cls={sec(1)} onNext={() => go(2)} />
        <StopFrontend cls={sec(2)} onNext={() => go(3)} />
        <StopBackend cls={sec(3)} onNext={() => go(4)} />
        <StopTesting cls={sec(4)} onNext={() => go(5)} />
        <StopDeploy cls={sec(5)} onNext={() => go(6)} />
        <StopDecisions cls={sec(6)} />
        <Finale cls={cn(s.fin, (!live || finOn) && s.on)} onExit={exit} />
      </main>
    </div>
  )
}
