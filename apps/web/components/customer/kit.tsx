import Link from "next/link"
import { ArrowLeft, Clock } from "lucide-react"
import { EasyQLogo } from "@/components/easyq-logo"
import { Button, type ButtonProps } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Building blocks shared by the customer frames (Scan, Join, Ticket,
 * AlmostTurn, YourTurn, CheckIn, Missed, Feedback, States): a phone-width
 * column, the logo header, tiles, notes and the 56 px pill buttons.
 */

export function CustomerPage({
  tone = "surface",
  className,
  children,
}: {
  tone?: "surface" | "lime"
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("min-h-dvh text-ink", tone === "lime" ? "bg-lime" : "bg-surface")}>
      <main className={cn("mx-auto flex min-h-dvh w-full max-w-[430px] flex-col gap-4 px-5 pb-7 pt-5", className)}>
        {children}
      </main>
    </div>
  )
}

export function CustomerHeader({ right, backHref }: { right?: React.ReactNode; backHref?: string }) {
  return (
    <header className="flex h-10 items-center justify-between">
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white"
        >
          <ArrowLeft className="h-[18px] w-[18px]" />
        </Link>
      ) : (
        <Link href="/" aria-label="easyQ home">
          <EasyQLogo markClassName="h-[26px] w-[26px]" />
        </Link>
      )}
      {right}
    </header>
  )
}

const PILL_TONES = {
  open: "bg-success text-[#3B4A00]",
  waiting: "bg-indigo-100 text-[#1E2A8A]",
  almost: "bg-warning text-[#6B4A00]",
  done: "bg-success text-[#3B4A00]",
  missed: "bg-error text-[#8A2418]",
  closed: "bg-mist text-slate-2",
} as const

/** The status chip in the top-right of each customer frame. */
export function StagePill({ tone, dot = true, children }: { tone: keyof typeof PILL_TONES; dot?: boolean; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-caption font-semibold", PILL_TONES[tone])}>
      {dot && <span className="h-[7px] w-[7px] rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function StatTile({
  label,
  value,
  tone = "white",
  className,
}: {
  label: string
  value: React.ReactNode
  tone?: "white" | "dark" | "grey"
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-0.5 rounded-[18px] px-4 py-3.5",
        tone === "dark" && "bg-graphite text-white",
        tone === "white" && "bg-white",
        tone === "grey" && "bg-[#F4F4F4]",
        className,
      )}
    >
      <span className={cn("text-caption", tone === "dark" ? "text-on-dark" : "text-slate")}>{label}</span>
      <span className="text-[1.375rem] font-semibold leading-tight">{value}</span>
    </div>
  )
}

/** The indigo note with a clock icon. */
export function CustomerNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-2xl bg-indigo-100 px-4 py-3.5 text-[0.875rem] leading-snug text-[#1E2A8A]">
      <Clock className="mt-px h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

/** Segmented bar: people ahead in ink, you in lime. Capped so it stays readable. */
export function AheadBar({ peopleAhead }: { peopleAhead: number }) {
  const ahead = Math.min(peopleAhead, 7)
  return (
    <span className="flex gap-1.5" aria-hidden="true">
      {Array.from({ length: ahead }).map((_, i) => (
        <span key={i} className="h-2 flex-1 rounded-full bg-ink" />
      ))}
      <span className="h-2 flex-1 rounded-full bg-lime" />
    </span>
  )
}

const CTA_TONES = {
  lime: "bg-lime text-ink hover:bg-lime/85",
  ink: "bg-ink text-white hover:bg-graphite",
  white: "bg-white text-ink hover:bg-white/80",
  danger: "bg-white text-[#8A2418] hover:bg-white/80",
} as const

/** The full-width 56 px pill button the frames use for every main action. */
export function Cta({
  tone = "lime",
  size = "lg",
  className,
  ...props
}: Omit<ButtonProps, "variant" | "size"> & { tone?: keyof typeof CTA_TONES; size?: "lg" | "md" }) {
  return (
    <Button
      {...props}
      className={cn(
        "w-full rounded-full font-semibold disabled:bg-mist disabled:text-slate disabled:opacity-100",
        size === "lg" ? "h-14 text-[1.0625rem]" : "h-[52px] text-base",
        CTA_TONES[tone],
        className,
      )}
    />
  )
}

/** Pushes what follows to the bottom of the screen. */
export function Footer({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mt-auto flex flex-col items-center gap-3 pt-2", className)}>{children}</div>
}

export function FinePrint({ children }: { children: React.ReactNode }) {
  return <span className="text-center text-caption text-slate">{children}</span>
}
