import { cn } from "@/lib/utils"
import { STATUS_TEXT, type Rail } from "../journey"
import { s } from "./parts"

/**
 * Sticky top bar: easyQ + "Recruiter mode", the LED showing which stop is
 * being served and what's left, "Back to easyQ", and the seven-segment rail.
 */
export function JourneyBar({ rail, onGo, onExit }: { rail: Rail; onGo: (i: number) => void; onExit: () => void }) {
  return (
    <div className="sticky top-0 z-30 border-b border-[#1E222B] bg-[rgba(11,13,18,0.94)] backdrop-blur-[14px]">
      <header className="flex flex-wrap items-center justify-between gap-3 px-7 pb-2.5 pt-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-11 items-center gap-2.5 rounded-full bg-[#161A22] pl-[7px] pr-4">
            <span className="flex h-[30px] w-[30px] items-center justify-center rounded-[10px] bg-lime">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M15.5 15.5 L20 20" />
              </svg>
            </span>
            <span className="text-[19px] font-semibold tracking-[-0.03em]">easyQ</span>
          </span>
          <span className={cn(s.hideS, "flex h-[34px] items-center gap-2 rounded-full bg-lime px-3.5 text-[14px] font-semibold text-ink")}>
            <span className="h-[7px] w-[7px] rounded-full bg-ink" />
            Recruiter mode
          </span>
        </div>

        <div
          className={cn(s.led, "flex h-[52px] items-center gap-3.5 rounded-2xl border border-[#1E222B] bg-[#05070A] pl-1.5 pr-[18px] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]")}
          role="status"
          aria-live="polite"
        >
          <span className="box-border flex h-10 min-w-16 items-center justify-center rounded-[11px] bg-ink px-2.5">
            <span className="text-[22px] font-bold tracking-[-0.02em] text-lime [text-shadow:0_0_12px_rgba(205,248,60,0.5)]">{rail.nowNum}</span>
          </span>
          <span className="flex min-w-0 flex-col gap-px">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8F9B]">{rail.nowTag}</span>
            <span className="whitespace-nowrap text-[15px] font-semibold">{rail.nowLabel}</span>
          </span>
          <span aria-hidden="true" className="h-7 w-px bg-[#262B36]" />
          <span className="flex flex-col gap-px">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8F9B]">{rail.servedText}</span>
            <span className="whitespace-nowrap text-[14px] font-semibold text-on-dark">{rail.waitText}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-full border-0 bg-white pl-[13px] pr-[18px] text-[15px] font-semibold text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5" />
            <path d="M11 6l-6 6 6 6" />
          </svg>
          Back to easyQ
        </button>
      </header>

      <nav aria-label="Journey progress" className="px-5 pb-2.5">
        <div className="grid grid-cols-7 gap-1.5">
          {rail.segments.map((seg, i) => (
            <button
              key={seg.n}
              type="button"
              onClick={() => onGo(i)}
              aria-label={seg.aria}
              className={cn(s.seg, s[seg.status], "flex min-h-11 cursor-pointer flex-col gap-[7px] rounded-xl border-0 bg-transparent px-2 pb-1.5 pt-2 text-left text-white")}
            >
              <span className={cn(s.bar, "relative block h-1 w-full overflow-hidden rounded-[4px] bg-[#262B36]")}>
                <span className={cn(s.fill, "absolute bottom-0 left-0 top-0 rounded-[4px] bg-lime")} style={{ width: `${seg.fill}%` }} />
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <span className={cn(s.dot, "h-[7px] w-[7px] shrink-0 rounded-full bg-slate")} />
                <span className={cn(s.num, s.mono, "text-[12px] text-[#8A8F9B]")}>{seg.n}</span>
                <span className={cn(s.lab, "overflow-hidden text-ellipsis whitespace-nowrap text-[13px] font-semibold")}>{seg.short}</span>
                <span className={cn(s.st, "ml-auto whitespace-nowrap text-[11px] font-semibold text-[#6E727A]")}>{STATUS_TEXT[seg.status]}</span>
              </span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
