"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { DECISIONS, STACK } from "./content"
import { CodeBlock, Eyebrow, H3, Mono, Pill, S, s, StopHeader, StopSection } from "./parts"

const RED = "#FF8A7A"
const LIME = "#CDF83C"

function Step({ dot, title, last, children }: { dot: string; title: React.ReactNode; last?: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("relative pl-[22px]", !last && "pb-4")}>
      <span className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full" style={{ background: dot }} />
      <span className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">{title}</span>
      <span className="text-[15px] leading-[1.55] text-on-dark">{children}</span>
    </li>
  )
}

const panel = "grid grid-cols-2 gap-10 rounded-[22px] border border-[#262B36] p-7 max-[960px]:grid-cols-1"

function DemoProblem() {
  return (
    <>
      <div className="flex flex-col gap-3.5">
        <span className="text-[22px] font-semibold leading-[1.3]">
          A recruiter can open the demo at 3 am and still see a working clinic, without faked numbers.
        </span>
        <p className="m-0 text-[16px] leading-[1.65] text-on-dark">
          One traffic model drives both two months of history and the live minute-by-minute simulation, and every simulated action goes
          through the real <Mono className="text-[14px]">TicketService</Mono>. History is simulated in memory with a stepping clock, then
          bulk-inserted: about 10 seconds for ~11,300 tickets instead of hours of round trips.
        </p>
        <Pill kind="implemented" className="self-start">
          Simulation live in the demo
        </Pill>
      </div>
      <ol className="m-0 flex list-none flex-col border-l border-[#262B36] p-0">
        <Step dot={RED} title="Symptom">
          At night: 8 people waiting and nobody being served. Counters only called above a floor of 8.
        </Step>
        <Step dot={RED} title="First fix, rejected by CI">
          “Call whenever nobody is served” passed locally, but the seed test caught it inflating history by 45% (11.3k → 16.4k tickets).
        </Step>
        <Step
          dot={LIME}
          title={
            <>
              Final fix <Pill kind="implemented">Implemented · PR #12</Pill>
            </>
          }
        >
          The last customer stays at the counter until the next can be called: always “serving”, same throughput.
        </Step>
        <Step dot={LIME} title="Proof" last>
          A regression test simulates an hour at 3 am and requires someone being served every minute.
        </Step>
      </ol>
    </>
  )
}

function RaceProblem() {
  return (
    <>
      <div className="flex flex-col gap-3.5">
        <span className="text-[22px] font-semibold leading-[1.3]">
          Serverless has no shared memory, but counters, customers and a minute job all touch the same line.
        </span>
        <p className="m-0 text-[16px] leading-[1.65] text-on-dark">
          So every guarantee moved into Postgres, each proven by a concurrent test: atomic numbering,{" "}
          <Mono className="text-[14px]">SKIP LOCKED</Mono> calling, compare-and-set hold expiry, and an atomic claim so “It’s your turn” is
          sent exactly once.
        </p>
        <Pill kind="implemented" className="self-start">
          Implemented
        </Pill>
      </div>
      <div className="flex flex-col gap-3">
        <Eyebrow>A production finding</Eyebrow>
        <span className="text-[16px] leading-[1.6] text-[#D6D9DF]">
          After a deploy, the minute job silently stopped moving queues. pg_net’s response log in Postgres showed a 401 every minute: the job
          secret was in Vault but not in Vercel.
        </span>
        <CodeBlock style={{ fontSize: 13 }}>
          net._http_response{"\n"}
          <span style={{ color: RED }}>401</span>
          {"  tick   every minute\n"}
          <S>200</S>
          {"  tick   after the fix"}
        </CodeBlock>
        <span className="text-[15px] leading-[1.6] text-[#8A8F9B]">
          The fix was configuration. The lesson became a check: deploy verification now reads the job’s response codes.
        </span>
      </div>
    </>
  )
}

const PROBLEMS = [
  { label: "A demo that’s always busy", Panel: DemoProblem },
  { label: "Race-free on serverless", Panel: RaceProblem },
]

export function StopDecisions({ cls }: { cls: string }) {
  const [problem, setProblem] = useState(0)
  const { Panel } = PROBLEMS[problem]

  return (
    <StopSection index={6} cls={cls} gap={48}>
      <StopHeader n="07" eyebrow="Stop 07 · Engineering decisions & future work" title="The calls I made, what they cost, and what’s next." />

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>Decisions and trade-offs</H3>
        <div className="overflow-x-auto">
          <div className="flex min-w-[820px] flex-col border-t border-[#262B36]">
            <div className="grid grid-cols-[44px_minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1.5fr)] gap-5 border-b border-[#262B36] py-3">
              <span />
              <Eyebrow>Decision</Eyebrow>
              <Eyebrow>Instead of</Eyebrow>
              <Eyebrow>Why, and the cost</Eyebrow>
            </div>
            {DECISIONS.map((d, i) => (
              <div
                key={d.what}
                className={cn(
                  s.trow,
                  "grid grid-cols-[44px_minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1.5fr)] gap-5 border-b border-[#1E222B] py-4 text-[15.5px] leading-[1.55]"
                )}
              >
                <span className={cn(s.mono, s.lime, "pt-0.5 text-[13px]")}>{String(i + 1).padStart(2, "0")}</span>
                <span className="font-semibold">{d.what}</span>
                <span className="text-[#8A8F9B]">{d.alt}</span>
                <span className="text-on-dark">{d.why}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={cn(s.rv, "flex flex-col gap-4")}>
        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <H3>The two hardest problems</H3>
          <div role="tablist" aria-label="Choose a problem" className="flex flex-wrap gap-1.5 rounded-full border border-[#1E222B] bg-[#12151C] p-[5px]">
            {PROBLEMS.map((p, i) => (
              <button
                key={p.label}
                type="button"
                role="tab"
                id={`rm-problem-tab-${i}`}
                aria-selected={problem === i}
                aria-controls="rm-problem-panel"
                tabIndex={problem === i ? 0 : -1}
                onClick={() => setProblem(i)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
                  const next = (i + (e.key === "ArrowRight" ? 1 : PROBLEMS.length - 1)) % PROBLEMS.length
                  setProblem(next)
                  document.getElementById(`rm-problem-tab-${next}`)?.focus()
                }}
                className={cn(s.ptab, problem === i && s.sel, "h-11 cursor-pointer rounded-full border-0 bg-transparent px-[18px] text-[15px] font-semibold text-[#E6E8EC]")}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div id="rm-problem-panel" role="tabpanel" aria-labelledby={`rm-problem-tab-${problem}`} className={panel}>
          <Panel />
        </div>
      </div>

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>Roadmap</H3>
        <div className="grid grid-cols-3 gap-6 border-t border-[#262B36] pt-5 max-[960px]:grid-cols-1">
          <div className="flex flex-col gap-2.5">
            <Pill kind="implemented" className="self-start">
              Implemented
            </Pill>
            <span className="text-[16px] leading-[1.6] text-[#D6D9DF]">
              Nine planned sessions, merged and live: customer flow, counter, setup and analytics, Postgres, auth, realtime and alerts, the
              demo, tests and deploy. Plus PR #12, the demo’s always-serving fix and its 3 am regression test.
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            <Pill kind="progress" className="self-start">
              In progress
            </Pill>
            <span className="text-[16px] leading-[1.6] text-[#D6D9DF]">
              Session 10, up next: a NestJS app that starts from core, contracts and auth, unchanged.
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            <Pill kind="planned" className="self-start">
              Planned
            </Pill>
            <span className="text-[16px] leading-[1.6] text-[#D6D9DF]">
              Sessions 11–13: every endpoint served by NestJS, verified by running the existing contract suite against it.
            </span>
          </div>
        </div>
      </div>

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>Stack, and why each piece</H3>
        <div className="flex flex-col border-t border-[#262B36]">
          {STACK.map((r) => (
            <div
              key={r.tool}
              className={cn(s.drow, s.trow, "grid grid-cols-[240px_minmax(0,1fr)] items-center gap-6 border-b border-[#1E222B] py-3")}
            >
              <span className="flex items-center gap-2.5 text-[15.5px] font-semibold">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
                  <img src={`/recruiter/logos/${r.logo}.svg`} alt="" width={16} height={16} className="h-4 w-4" />
                </span>
                {r.tool}
              </span>
              <span className="text-[15px] leading-[1.55] text-on-dark">{r.why}</span>
            </div>
          ))}
        </div>
      </div>
    </StopSection>
  )
}
