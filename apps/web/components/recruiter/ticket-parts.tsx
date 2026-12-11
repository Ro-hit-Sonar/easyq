import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"
import s from "./recruiter.module.css"

/** Right-pointing arrow used on the ticket CTA and the phone strip. */
export function ArrowRight({ size, stroke, width }: { size: number; stroke: string; width: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  )
}

/** The white R-01 ticket with its scalloped bottom edge. */
export function TicketPaper({ onTake }: { onTake: () => void }) {
  return (
    <div className={cn(s.paper, "flex flex-col gap-2.5 bg-white px-4 pb-6 pt-[22px] shadow-[0_10px_24px_rgba(11,13,18,0.18)]")}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold">Recruiter mode</span>
        <span className="rounded-full bg-lime px-[9px] py-[3px] text-[12px] font-semibold">Priority</span>
      </div>
      <div aria-hidden="true" className="border-t-[1.5px] border-dashed border-[#C9CCD3]" />
      <span className="text-[60px] font-bold leading-[0.9] tracking-[-0.045em]">R-01</span>
      <span className="text-[17px] font-semibold leading-[1.2]">Here from my resume?</span>
      <span className="text-[14px] leading-[1.35] text-slate">Skip the line and see how easyQ is built.</span>
      <span className="flex items-center justify-between rounded-[10px] bg-surface px-2.5 py-2 text-[13px]">
        <span className="text-slate">Your wait</span>
        <span className="flex items-center gap-1.5 font-bold">
          <span className="h-[7px] w-[7px] rounded-full bg-[#3B8F2A]" />0 min
        </span>
      </span>
      <button
        type="button"
        onClick={onTake}
        className={cn(s.cta, "flex h-[46px] cursor-pointer items-center justify-between rounded-full border-0 bg-ink py-0 pl-4 pr-2 font-[inherit] text-[15px] font-semibold text-white")}
      >
        Take the fast lane
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white">
          <ArrowRight size={16} stroke="#0B0D12" width={2.2} />
        </span>
      </button>
    </div>
  )
}

/** Just the scalloped strip of paper left in the slot after the ticket is torn off. */
export function TicketStub() {
  return <div aria-hidden="true" className={cn(s.paper, "absolute left-0 top-0 h-[22px] w-[184px] bg-white")} />
}

/** The black machine head: LED number, lane name, blinking "Open now", paper slot. */
export function MachineHead({ headRef }: { headRef?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={headRef}
      className="absolute right-0 top-0 z-[2] box-border flex h-[126px] w-[236px] gap-3.5 rounded-l-[30px] bg-ink px-[18px] pt-[18px] shadow-[0_22px_44px_rgba(11,13,18,0.35)]"
    >
      <span className="flex h-[58px] w-[86px] shrink-0 items-center justify-center rounded-[14px] bg-[#05070A] text-[27px] font-bold tracking-[-0.02em] text-lime shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] [text-shadow:0_0_12px_rgba(205,248,60,0.55)]">
        R-01
      </span>
      <span className="flex flex-col gap-[3px] pt-1">
        <span className="text-[15px] font-semibold text-white">Recruiter mode</span>
        <span className="text-[12px] text-[#A3A8B3]">Priority lane</span>
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-lime">
          <span className={cn(s.blink, "h-[7px] w-[7px] rounded-full bg-lime")} />
          Open now
        </span>
      </span>
      <span
        aria-hidden="true"
        className="absolute bottom-3.5 left-[18px] right-[18px] h-2 rounded-[4px] border-b border-[#343944] bg-black shadow-[inset_0_2px_3px_rgba(0,0,0,0.9)]"
      />
    </div>
  )
}

/**
 * The lime edge tab, pinned to the right of the viewport. It appears after ×
 * (tap to reprint) and whenever the hero ticket has scrolled out of view
 * ("docked": tap to take the fast lane). On phones it only shows docked, as a
 * compact R-01 tab without the vertical label.
 */
export function TicketTab({ docked, onClick }: { docked: boolean; onClick: (el: HTMLElement) => void }) {
  return createPortal(
    <button
      type="button"
      onClick={(e) => onClick(e.currentTarget)}
      data-docked={docked || undefined}
      aria-label={docked ? "Recruiter mode: take the fast lane" : "Open recruiter mode ticket"}
      className={cn(
        s.scope,
        s.tab,
        s.tabIn,
        "fixed right-0 top-[236px] z-40 flex w-14 cursor-pointer flex-col items-center gap-3 rounded-l-[20px] border-0 bg-lime px-0 pb-[18px] pt-2.5 font-sans leading-[normal] text-ink shadow-[0_14px_30px_rgba(11,13,18,0.25)]"
      )}
    >
      <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-ink text-[12px] font-bold text-lime">R-01</span>
      <span className={cn(s.tabLabel, "rotate-180 whitespace-nowrap text-[15px] font-semibold [writing-mode:vertical-rl]")}>Recruiter mode</span>
    </button>,
    document.body
  )
}

/** The phone version (820px and below): a tear-off strip under the header. */
export function TicketStrip({ onGo, header }: { onGo: (el: HTMLElement) => void; header?: "single" | "wrapped" }) {
  return (
    <button
      type="button"
      data-header={header}
      onClick={(e) => onGo(e.currentTarget)}
      className={cn(
        s.scope,
        s.strip,
        "absolute left-4 right-4 top-[100px] z-[5] h-[60px] leading-[normal] cursor-pointer items-center gap-3 overflow-hidden rounded-[18px] border-0 bg-ink py-0 pl-0 pr-2.5 text-left font-[inherit] text-white shadow-[0_14px_30px_rgba(11,13,18,0.3)]"
      )}
    >
      <span className="flex w-[74px] shrink-0 items-center justify-center self-stretch border-r-2 border-dashed border-ink bg-lime text-[18px] font-bold tracking-[-0.02em] text-ink">
        R-01
      </span>
      <span className="flex min-w-0 flex-grow flex-col gap-px">
        <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[15px] font-semibold">Here from my resume?</span>
        <span className="text-[13px] text-[#A3A8B3]">Recruiter mode · no wait</span>
      </span>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime">
        <ArrowRight size={18} stroke="#0B0D12" width={2.2} />
      </span>
    </button>
  )
}
