/** Display helpers for the customer screens. Presentation only: the rules live in @easyq/core. */

export function ordinal(n: number): string {
  const j = n % 10
  const k = n % 100
  if (j === 1 && k !== 11) return `${n}st`
  if (j === 2 && k !== 12) return `${n}nd`
  if (j === 3 && k !== 13) return `${n}rd`
  return `${n}th`
}

export function minutes(total: number): string {
  if (total < 1) return "Next"
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export function people(n: number): string {
  return `${n} ${n === 1 ? "person" : "people"}`
}

/** "10:42 am" in the viewer's own time zone. */
export function clockTime(iso: string): string {
  return new Date(iso)
    .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
    .toLowerCase()
}

/** "tomorrow at 9:00 am", "today at 9:00 am" or "Mon at 9:00 am". */
export function whenOpens(iso: string, now = new Date()): string {
  const date = new Date(iso)
  const dayDiff = Math.round(
    (new Date(date.toDateString()).getTime() - new Date(now.toDateString()).getTime()) / 86_400_000,
  )
  const day =
    dayDiff === 0 ? "today" : dayDiff === 1 ? "tomorrow" : date.toLocaleDateString("en-IN", { weekday: "long" })
  return `${day} at ${clockTime(iso)}`
}

/** "2:45" from a number of seconds. */
export function countdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}
