import { cn } from "@/lib/utils"
import { ArrowUpRight, GITHUB_URL, LIVE_URL, Pill, s, Wrap } from "./parts"

const FACTS = [
  { n: "41", text: "versioned API endpoints, one zod contract" },
  { n: "14", text: "Postgres tables, row-level security on each" },
  { n: "337", text: "unit and integration tests, plus contract, e2e and smoke suites" },
  { n: "9", text: "planned sessions, each with its own branch, PR and CI run" },
]

export function Intro() {
  return (
    <section className={cn(s.intro, "pb-14 pt-24")}>
      <Wrap gap={28}>
        <span className={cn(s.rv, "flex h-9 items-center gap-2 self-start rounded-full border-[1.5px] border-lime px-4 text-[14px] font-semibold text-lime")}>
          <span className="h-[7px] w-[7px] rounded-full bg-lime" />
          Ticket R-01 · backstage pass
        </span>
        <h1
          className={cn(s.rv, "m-0 max-w-[900px] text-[clamp(42px,6vw,84px)] font-semibold leading-none tracking-[-0.045em]")}
          style={{ animationDelay: ".06s" }}
        >
          How easyQ is built, and why it’s built this way.
        </h1>
        <p className={cn(s.rv, "m-0 max-w-[660px] text-[20px] leading-[1.6] text-[#C4C8D0]")} style={{ animationDelay: ".12s" }}>
          easyQ is a queue system for clinics, banks and service desks. Customers join from their phone, staff call the next person from a
          counter screen, and owners run the day from a dashboard. Seven stops follow it from the problem to the trade-offs.
        </p>

        <div
          className={cn(s.rv, "grid grid-cols-4 border-y border-[#1E222B] max-[960px]:grid-cols-2 max-[560px]:grid-cols-1")}
          style={{ animationDelay: ".18s" }}
        >
          {FACTS.map((f, i) => (
            <div
              key={f.n}
              className={cn(
                "flex flex-col gap-1 py-[22px]",
                i === 0 ? "pl-0 pr-5" : "border-l border-[#1E222B] px-5",
                // When the grid wraps, the first cell of each row loses its divider and indent.
                i === 2 && "max-[960px]:border-l-0 max-[960px]:pl-0",
                "max-[560px]:border-l-0 max-[560px]:pl-0"
              )}
            >
              <span className="text-[40px] font-bold tracking-[-0.04em]">{f.n}</span>
              <span className="text-[15px] text-on-dark">{f.text}</span>
            </div>
          ))}
        </div>

        <div className={cn(s.rv, "flex flex-wrap items-center justify-between gap-[18px]")} style={{ animationDelay: ".24s" }}>
          <div className="flex flex-wrap items-center gap-2.5 text-[15px] text-on-dark">
            <span>Status key:</span>
            <Pill kind="implemented">Implemented</Pill>
            <Pill kind="progress">In progress</Pill>
            <Pill kind="planned">Planned</Pill>
            <span className="text-[#8A8F9B]">Everything is live unless it’s labelled otherwise.</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href={LIVE_URL}
              target="_blank"
              rel="noopener"
              className={cn(s.btnLime, "flex h-12 items-center gap-2 rounded-full bg-lime px-5 text-[16px] font-semibold no-underline")}
            >
              Try the live demo
              <ArrowUpRight />
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener"
              className={cn(s.btnGhost, "flex h-12 items-center gap-2 rounded-full border border-[#3A3F4B] px-5 text-[16px] font-semibold no-underline")}
            >
              Read the code on GitHub
            </a>
          </div>
        </div>
      </Wrap>
    </section>
  )
}
