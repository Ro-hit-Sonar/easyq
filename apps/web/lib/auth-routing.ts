import type { MeResponse, Role } from "@easyq/contracts"

/** Where someone lands after signing in: setup without a business, the counter for staff, else the dashboard. */
export function homeFor(me: MeResponse | null): string {
  if (!me?.membership) return "/setup"
  return me.membership.role === "staff" ? "/counter" : "/dashboard"
}

/** A `?next=` value we are willing to follow: a path on this site, never another origin. */
export function safeNext(next: string | null | undefined): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null
}

/** Which roles may open a staff screen. Everything else under /dashboard is owner-only. */
export function rolesFor(pathname: string): Role[] {
  if (pathname.startsWith("/counter")) return ["owner", "manager", "staff"]
  if (pathname === "/dashboard") return ["owner", "manager", "staff"]
  if (pathname.startsWith("/dashboard/overview")) return ["owner", "manager"]
  return ["owner"]
}
