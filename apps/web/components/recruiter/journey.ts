/**
 * Recruiter mode's backstage page treats the visitor as ticket R-01 moving
 * through seven "stops". This is the board's renderVals maths
 * (RecruiterMode.dc.html), kept pure so it can be tested on its own.
 */

export type Stop = { n: string; short: string; title: string; min: number }

export const STOPS: readonly Stop[] = [
  { n: "01", short: "Problem & flow", title: "Problem & user flow", min: 1 },
  { n: "02", short: "Design & UX", title: "Design & user experience", min: 2 },
  { n: "03", short: "Frontend", title: "Frontend engineering", min: 2 },
  { n: "04", short: "Backend & data", title: "Backend & database", min: 3 },
  { n: "05", short: "Testing", title: "Testing & quality assurance", min: 2 },
  { n: "06", short: "Deploy & security", title: "Deployment, analytics & security", min: 2 },
  { n: "07", short: "Decisions & next", title: "Decisions & future work", min: 2 },
]

export type StopStatus = "served" | "serving" | "next" | "waiting"

export const STATUS_TEXT: Record<StopStatus, string> = {
  served: "Served",
  serving: "Now serving",
  next: "Up next",
  waiting: "Waiting",
}

export type JourneyPosition = {
  /** Index of the stop being read, or -1 before the first one. */
  active: number
  /** How far through the active stop, 0–1. */
  frac: number
  /** The finale is in view (or the page is scrolled to the end). */
  done: boolean
}

export type RailSegment = Stop & { status: StopStatus; fill: number; aria: string }

export type Rail = {
  segments: RailSegment[]
  /** LED: the big number, the small tag above the label, the label. */
  nowNum: string
  nowTag: string
  nowLabel: string
  servedText: string
  waitText: string
}

export function stopStatus(i: number, { active, done }: Pick<JourneyPosition, "active" | "done">): StopStatus {
  if (done || i < active) return "served"
  if (i === active) return "serving"
  if (i === active + 1) return "next"
  return "waiting"
}

/** Minutes of reading left: the rest of the active stop plus every later one, at least 1. */
export function minutesLeft({ active, frac }: Pick<JourneyPosition, "active" | "frac">): number {
  let left = 0
  STOPS.forEach((s, i) => {
    if (i > active) left += s.min
    else if (i === active) left += s.min * (1 - frac)
  })
  return Math.max(1, Math.round(left))
}

export function railState(pos: JourneyPosition): Rail {
  const { active, frac, done } = pos
  const segments = STOPS.map((s, i) => {
    const status = stopStatus(i, pos)
    const fill = status === "served" ? 100 : status === "serving" ? Math.round(frac * 100) : 0
    return { ...s, status, fill, aria: `Stop ${s.n}, ${s.title}: ${STATUS_TEXT[status]}` }
  })
  const served = done ? STOPS.length : Math.max(0, active)
  const left = minutesLeft(pos)
  const next = STOPS[active + 1]

  let waitText: string
  if (done) waitText = "No wait left"
  else if (active < 0) waitText = `About ${left} min in total`
  else if (next) waitText = `Next: ${next.short} · ~${left} min`
  else waitText = `Last stop · ~${left} min`

  return {
    segments,
    nowNum: done || active < 0 ? "R-01" : STOPS[active].n,
    nowTag: done ? "All stops" : active < 0 ? "Up next" : "Now serving",
    nowLabel: done ? "Served. Thanks for visiting" : active < 0 ? `${STOPS[0].n} · ${STOPS[0].title}` : STOPS[active].title,
    servedText: `${served} of ${STOPS.length} served`,
    waitText,
  }
}
