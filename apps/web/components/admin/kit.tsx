import { cn } from "@/lib/utils"

/** Status pill colours from the Admin frames. */
const PILL = {
  open: "bg-success text-[#3B4A00]",
  active: "bg-success text-[#3B4A00]",
  serving: "bg-lime text-ink",
  free: "bg-success text-[#3B4A00]",
  paused: "bg-mist text-[#3A3E46]",
  offline: "bg-mist text-[#3A3E46]",
  closed: "bg-mist text-[#3A3E46]",
  busy: "bg-warning text-[#6B4A00]",
  quiet: "bg-indigo-100 text-[#1E2A8A]",
  invited: "bg-indigo-100 text-[#1E2A8A]",
} as const
export type PillTone = keyof typeof PILL

export function Pill({ tone, children, className }: { tone: PillTone; children?: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-[3px] text-xs font-semibold", PILL[tone], className)}>
      {children ?? tone.charAt(0).toUpperCase() + tone.slice(1)}
    </span>
  )
}

/** White admin card, 28px radius. */
export function Panel({ children, className, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("rounded-panel bg-white px-6 py-[22px]", className)} {...rest}>
      {children}
    </section>
  )
}

export function PageTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 py-8">
      <h1 className="text-[1.875rem] font-normal leading-[1.1] tracking-[-0.02em] sm:text-[2.5rem]">{children}</h1>
      {aside}
    </div>
  )
}

/** Main column under the admin header. */
export function AdminMain({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-[1600px] px-4 pb-20 sm:px-6">{children}</main>
}

export function LoadState({ connection, label }: { connection: string; label: string }) {
  if (connection === "loading")
    return <p className="py-24 text-center text-slate" role="status">Loading {label}…</p>
  return (
    <p className="mt-6 rounded-card bg-error px-5 py-4 text-[0.9375rem]" role="alert">
      Can’t load {label} right now. This page retries every few seconds.
    </p>
  )
}
