/** Whole minutes since an ISO time (0 when missing or in the future). */
export const minutesSince = (iso: string | null, now = Date.now()) =>
  iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000)) : 0

/** "0:42", "12:05": minutes and seconds since an ISO time. */
export function elapsed(iso: string | null, now = Date.now()): string {
  if (!iso) return "0:00"
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}
