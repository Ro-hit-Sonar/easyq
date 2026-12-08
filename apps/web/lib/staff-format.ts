/** Whole minutes since an ISO time (0 when missing or in the future). */
export const minutesSince = (iso: string | null, now = Date.now()) =>
  iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000)) : 0

/** "0:42", "12:05": minutes and seconds since an ISO time. */
export function elapsed(iso: string | null, now = Date.now()): string {
  if (!iso) return "0:00"
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

/** 8 → "8 am", 12 → "12 pm", 0 → "12 am". */
export function formatHour(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${h} ${hour < 12 ? "am" : "pm"}`
}

/** "Now", "5 min ago", "2 h ago", "3 days ago". */
export function timeAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return "Not yet"
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (minutes < 2) return "Now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? "day" : "days"} ago`
}
