import { cn } from "@/lib/utils"
import s from "../recruiter.module.css"

export { s }

export const LIVE_URL = "https://easyq.rohittech.in"
export const GITHUB_URL = "https://github.com/Ro-hit-Sonar/easyq"

/** Centred 1160px measure used by every section (18px gutters at 560px and below). */
export function Wrap({ gap, center, children }: { gap: number; center?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mx-auto box-border flex max-w-[1160px] flex-col px-8 max-[560px]:px-[18px]",
        center && "items-center text-center"
      )}
      style={{ gap }}
    >
      {children}
    </div>
  )
}

/**
 * One of the seven stops. `alt` gives it the raised #0E1117 band. `cls` is the
 * reveal/served/current state from the page.
 */
export function StopSection({
  index,
  alt,
  cls,
  gap = 44,
  children,
}: {
  index: number
  alt?: boolean
  cls: string
  gap?: number
  children: React.ReactNode
}) {
  return (
    <section
      data-sec={index}
      className={cn(
        cls,
        "scroll-mt-[150px] pb-12 pt-[72px]",
        alt && "border-y border-[#1A1E27] bg-[#0E1117]"
      )}
    >
      <Wrap gap={gap}>{children}</Wrap>
    </section>
  )
}

function Check() {
  return (
    <svg className={s.bc} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5 9-10" />
    </svg>
  )
}

/** Stop number badge (turns into a lime check once served), eyebrow, h2 and optional lead. */
export function StopHeader({ n, eyebrow, title, lead }: { n: string; eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="flex max-w-[760px] flex-col gap-4">
      <div className={cn(s.rv, "flex items-center gap-3")}>
        <span className={cn(s.badge, "flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#3A3F4B] text-[14px] font-bold text-on-dark")}>
          <span className={s.bn}>{n}</span>
          <Check />
        </span>
        <span className={s.eyebrow}>{eyebrow}</span>
      </div>
      <h2
        className={cn(s.rv, "m-0 text-[clamp(34px,4.4vw,58px)] font-semibold leading-[1.04] tracking-[-0.04em]")}
        style={{ animationDelay: ".05s" }}
      >
        {title}
      </h2>
      {lead && (
        <p className={cn(s.rv, "m-0 text-[19px] leading-[1.6] text-[#C4C8D0]")} style={{ animationDelay: ".1s" }}>
          {lead}
        </p>
      )}
    </div>
  )
}

export function H3({ size = 24, children, className }: { size?: 24 | 26 | 28; children: React.ReactNode; className?: string }) {
  const tone = {
    24: "text-[24px] tracking-[-0.02em]",
    26: "text-[26px] leading-[1.2] tracking-[-0.03em]",
    28: "text-[28px] tracking-[-0.03em]",
  }[size]
  return <h3 className={cn("m-0 font-semibold", tone, className)}>{children}</h3>
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn(s.eyebrow, className)}>{children}</span>
}

export function Mono({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={cn(s.mono, className)} style={style}>
      {children}
    </span>
  )
}

export function Pill({ kind, children, className }: { kind: "implemented" | "progress" | "planned"; children: React.ReactNode; className?: string }) {
  const k = { implemented: s.pi, progress: s.pp, planned: s.pn }[kind]
  return <span className={cn(s.pill, k, className)}>{children}</span>
}

/** A code sample with its file path above it. Children use <K>, <S>, <C> for highlighting. */
export function CodeBlock({ file, children, style }: { file?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div>
      {file && <div className={s.file}>{file}</div>}
      <pre className={s.code} style={style}>
        {children}
      </pre>
    </div>
  )
}
export const K = ({ children }: { children: React.ReactNode }) => <span className={s.k}>{children}</span>
export const S = ({ children }: { children: React.ReactNode }) => <span className={s.s}>{children}</span>
export const C = ({ children }: { children: React.ReactNode }) => <span className={s.c}>{children}</span>

/** A screenshot from production (public/recruiter). */
export function Shot({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- images are unoptimized in this app (next.config)
  return <img className={s.shot} src={`/recruiter/${src}`} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
}

export function NextStopButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        s.rv,
        s.nextBtn,
        "flex min-h-11 cursor-pointer items-center gap-2.5 self-start rounded-full border border-[#3A3F4B] bg-transparent px-[18px] py-2 text-left text-[15px] font-semibold text-on-dark"
      )}
    >
      {children}
      <svg className="shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#CDF83C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 5v14" />
        <path d="M6 13l6 6 6-6" />
      </svg>
    </button>
  )
}

/** Two-column definition row (label | text) used by several tables; one column at 560px and below. */
export function DefRow({
  label,
  cols,
  children,
  labelClass,
  textClass,
  className,
  hover = true,
}: {
  label: React.ReactNode
  cols: string
  children: React.ReactNode
  labelClass?: string
  textClass?: string
  className?: string
  /** Rows highlight on hover, except where the board leaves them plain. */
  hover?: boolean
}) {
  return (
    <div
      className={cn(s.drow, hover && s.trow, "grid gap-6 border-b border-[#1E222B] py-3.5 text-[16px] leading-[1.5]", className)}
      style={{ gridTemplateColumns: cols }}
    >
      <span className={labelClass ?? "font-semibold"}>{label}</span>
      <span className={textClass ?? "text-on-dark"}>{children}</span>
    </div>
  )
}

/** Keyboard key chip. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className={cn(s.mono, "rounded-[7px] border border-[#2C313C] bg-[#1A1E27] px-[9px] py-1 text-[13px] text-white")}>{children}</span>
  )
}

export function ArrowUpRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17L17 7" />
      <path d="M8 7h9v9" />
    </svg>
  )
}

/** Small "→" between architecture boxes; hidden when the grid collapses. */
export function ArchArrow() {
  return (
    <span aria-hidden="true" className={cn(s.hideS, "flex items-center justify-center text-[20px] text-bar-off")}>
      →
    </span>
  )
}
