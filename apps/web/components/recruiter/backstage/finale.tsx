import { cn } from "@/lib/utils"
import { ArrowUpRight, GITHUB_URL, LIVE_URL, s, Wrap } from "./parts"

/** "You've been served." The ticket gets its SERVED stamp when this comes into view. */
export function Finale({ cls, onExit }: { cls: string; onExit: () => void }) {
  return (
    <section data-fin="1" className={cn(cls, "scroll-mt-[150px] border-t border-[#1A1E27] py-24")}>
      <Wrap gap={24} center>
        <span className={cn(s.rv, "relative inline-flex")}>
          <span className="flex items-center gap-3.5 rounded-[18px] border border-[#1E222B] bg-[#05070A] px-5 py-3.5">
            <span className="text-[38px] font-bold tracking-[-0.03em] text-lime">R-01</span>
            <span className="flex flex-col items-start gap-0.5">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#8A8F9B]">Ticket status</span>
              <span className="text-[16px] font-semibold">7 of 7 stops</span>
            </span>
          </span>
          <span
            aria-hidden="true"
            className={cn(s.stamp, "absolute -right-[30px] -top-4 rounded-[10px] border-[3px] border-lime bg-ink px-[11px] py-[5px] text-[15px] font-bold tracking-[0.1em] text-lime")}
          >
            SERVED
          </span>
        </span>
        <h2
          className={cn(s.rv, "m-0 text-[clamp(40px,5.4vw,76px)] font-semibold leading-none tracking-[-0.045em]")}
          style={{ animationDelay: ".06s" }}
        >
          You’ve been served.
        </h2>
        <p className={cn(s.rv, "m-0 max-w-[560px] text-[19px] leading-[1.6] text-[#C4C8D0]")} style={{ animationDelay: ".12s" }}>
          The demo clinic is open right now with every role available, and the code behind every claim on this page is on GitHub.
        </p>
        <div className={cn(s.rv, "flex flex-wrap justify-center gap-3")} style={{ animationDelay: ".18s" }}>
          <a
            href={LIVE_URL}
            target="_blank"
            rel="noopener"
            className={cn(s.btnLime, "flex h-[52px] items-center gap-2 rounded-full bg-lime px-[22px] text-[16px] font-semibold no-underline")}
          >
            Try the live demo
            <ArrowUpRight />
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener"
            className={cn(s.btnGhost, "flex h-[52px] items-center rounded-full border border-[#3A3F4B] px-[22px] text-[16px] font-semibold no-underline")}
          >
            Read the code on GitHub
          </a>
          <button
            type="button"
            onClick={onExit}
            className="h-[52px] cursor-pointer rounded-full border-0 bg-transparent px-[22px] text-[16px] font-semibold text-on-dark"
          >
            Back to easyQ
          </button>
        </div>
        <span className={cn(s.rv, "text-[14px] text-[#8A8F9B]")} style={{ animationDelay: ".24s" }}>
          Designed and built by Rohit Sonar ·{" "}
          <a href="https://rohittech.in" target="_blank" rel="noopener">
            rohittech.in
          </a>
        </span>
      </Wrap>
    </section>
  )
}
