import { CustomerHeader, CustomerPage, Footer } from "./kit"
import { cn } from "@/lib/utils"

const ICON_TONES = {
  closed: "bg-mist text-slate-2",
  full: "bg-warning text-[#6B4A00]",
  offline: "bg-indigo-100 text-[#1E2A8A]",
  ended: "bg-error text-[#8A2418]",
  done: "bg-success text-[#3B4A00]",
} as const

/**
 * The customer cards from the States frame: queue closed, queue full,
 * offline and ticket ended. Always say what happened and what to do next.
 */
export function StateScreen({
  tone,
  icon,
  title,
  body,
  actions,
  headerRight,
  backHref,
}: {
  tone: keyof typeof ICON_TONES
  icon: React.ReactNode
  title: string
  body: React.ReactNode
  actions?: React.ReactNode
  headerRight?: React.ReactNode
  backHref?: string
}) {
  return (
    <CustomerPage>
      <CustomerHeader right={headerRight} backHref={backHref} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3.5 px-2 text-center">
        <span
          className={cn("flex h-16 w-16 items-center justify-center rounded-full text-[1.625rem] font-bold", ICON_TONES[tone])}
          aria-hidden="true"
        >
          {icon}
        </span>
        <h1 className="text-[1.5rem] font-semibold leading-tight">{title}</h1>
        <p className="text-[0.9375rem] leading-relaxed text-slate">{body}</p>
      </div>
      {actions && <Footer>{actions}</Footer>}
    </CustomerPage>
  )
}

export function LoadingScreen({ label = "Loading…" }: { label?: string }) {
  return (
    <CustomerPage>
      <CustomerHeader />
      <div className="flex flex-1 flex-col gap-3.5" aria-busy="true" aria-label={label}>
        <span className="h-8 w-1/2 rounded-chip bg-mist/70" />
        <span className="h-44 rounded-panel bg-mist/60" />
        <div className="grid grid-cols-2 gap-2.5">
          <span className="h-[72px] rounded-[18px] bg-mist/60" />
          <span className="h-[72px] rounded-[18px] bg-mist/60" />
        </div>
        <span className="sr-only">{label}</span>
      </div>
    </CustomerPage>
  )
}
