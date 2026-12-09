/** Building an Intl formatter is slow; one per time zone is reused (the demo history calls these ~a million times). */
const dayFormats = new Map<string, Intl.DateTimeFormat>()
const wallFormats = new Map<string, Intl.DateTimeFormat>()
function formatter(
  cache: Map<string, Intl.DateTimeFormat>,
  timeZone: string,
  options: () => Intl.DateTimeFormatOptions,
  locale = "en-CA",
): Intl.DateTimeFormat {
  let f = cache.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options())
    cache.set(timeZone, f)
  }
  return f
}

/** Calendar day (YYYY-MM-DD) of `date` in an IANA time zone. */
export function serviceDay(date: Date, timeZone: string): string {
  const parts = formatter(dayFormats, timeZone, () => ({
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

interface WallTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  /** 0 = Sunday … 6 = Saturday, like `Date.getUTCDay()`. */
  weekday: number
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

/** The local date and time of `date` in an IANA time zone. */
export function wallTime(date: Date, timeZone: string): WallTime {
  const parts = formatter(wallFormats, timeZone, () => ({
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }), "en-US").formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
  }
}

/** The instant at which the clocks in `timeZone` show the given local date and time. */
export function zonedTimeToUtc(
  local: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone: string,
): Date {
  const asUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute)
  const offsetAt = (instant: number) => {
    const w = wallTime(new Date(instant), timeZone)
    return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute) - instant
  }
  // Two passes settle the offset around daylight-saving changes.
  let guess = asUtc - offsetAt(asUtc)
  guess = asUtc - offsetAt(guess)
  return new Date(guess)
}
