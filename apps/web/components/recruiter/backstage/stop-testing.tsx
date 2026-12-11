import { cn } from "@/lib/utils"
import { TESTS, testBarWidth } from "./content"
import { CodeBlock, Eyebrow, H3, K, NextStopButton, S, s, StopHeader, StopSection } from "./parts"

const chip = "rounded-[10px] bg-[#161A22] px-3.5 py-2 text-[15px] font-semibold"

/** One CI job: a mono label, then its steps joined by arrows. */
function Pipeline({ job, steps }: { job: string; steps: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className={cn(s.mono, "w-16 text-[13px] text-[#8A8F9B]")}>{job}</span>
      {steps.map((step, i) => (
        <span key={step} className="contents">
          {i > 0 && (
            <span aria-hidden="true" className="text-bar-off">
              →
            </span>
          )}
          <span className={chip}>{step}</span>
        </span>
      ))}
    </div>
  )
}

export function StopTesting({ cls, onNext }: { cls: string; onNext: () => void }) {
  return (
    <StopSection index={4} cls={cls}>
      <StopHeader
        n="05"
        eyebrow="Stop 05 · Testing & quality assurance"
        title="Every guarantee from stop 04 has a test that tries to break it."
        lead="Core’s whole suite runs twice, on in-memory repositories and on real Postgres, with the same assertions. Then the API is tested over HTTP, and the live site is checked after each deploy."
      />

      <div className={cn(s.rv, "flex flex-col border-t border-[#262B36]")}>
        {TESTS.map((t) => (
          <div
            key={t.name}
            className={cn(
              s.trow,
              "grid grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.7fr)] items-center gap-6 border-b border-[#1E222B] py-4 max-[960px]:grid-cols-1"
            )}
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-[17px] font-semibold">{t.name}</span>
              <span className="text-[14px] text-[#8A8F9B]">{t.tool}</span>
            </span>
            <span className="flex items-center gap-3">
              <span className="h-2 flex-grow overflow-hidden rounded-full bg-[#1A1E27]">
                <span className="block h-full rounded-full" style={{ width: testBarWidth(t.count), background: t.color }} />
              </span>
              <span className="w-9 text-right text-[19px] font-bold">{t.count}</span>
            </span>
            <span className="text-[15px] leading-[1.55] text-on-dark">{t.proves}</span>
          </div>
        ))}
      </div>

      <div className={cn(s.rv, "grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] items-start gap-10 max-[960px]:grid-cols-1")}>
        <div className="flex flex-col gap-3.5">
          <Eyebrow>Testing example</Eyebrow>
          <H3 size={26}>Seven counters, five people, one moment.</H3>
          <p className="m-0 text-[16px] leading-[1.65] text-on-dark">
            This runs against a real Postgres 15 container in CI. If two counters could ever call the same person, it fails.
          </p>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[15px] leading-[1.55] text-[#D6D9DF]">
            <li className="flex gap-2.5">
              <span className={s.lime}>→</span>Owner B gets 403 on owner A’s data for every endpoint. The cases are generated, and CI fails if a
              new endpoint has none.
            </li>
            <li className="flex gap-2.5">
              <span className={s.lime}>→</span>Regression tests are written to fail first, on the old code, before the fix.
            </li>
          </ul>
        </div>
        <CodeBlock file="packages/db/test/db/prisma-repositories.test.ts">
          it(<S>&quot;never calls the same customer to two counters (FOR UPDATE SKIP LOCKED)&quot;</S>, <K>async</K> () =&gt; {"{"}
          {"\n  "}
          <K>const</K> {"{ repos, services, queue }"} = <K>await</K> freshBusiness(){"\n  "}
          <K>for</K> (<K>const</K> name <K>of</K> [<S>&quot;Asha&quot;</S>, <S>&quot;Bilal&quot;</S>, <S>&quot;Chen&quot;</S>, <S>&quot;Dev&quot;</S>,{" "}
          <S>&quot;Esha&quot;</S>]){"\n    "}
          <K>await</K> services.tickets.join(queue.id, {"{ name }"}){"\n\n  "}
          <K>const</K> claims = <K>await</K> Promise.all(Array.from({"{ length: 7 }"}, () =&gt;{"\n    "}
          repos.tickets.claimNext(queue.id, {"{"} status: <S>&quot;called&quot;</S> {"}"}))){"\n  "}
          <K>const</K> called = claims.filter((t) =&gt; t !== <K>null</K>).map((t) =&gt; t.name){"\n  "}
          expect(called.sort()).toEqual([<S>&quot;Asha&quot;</S>, <S>&quot;Bilal&quot;</S>, <S>&quot;Chen&quot;</S>, <S>&quot;Dev&quot;</S>,{" "}
          <S>&quot;Esha&quot;</S>]){"\n  "}
          expect(claims.filter((t) =&gt; t === <K>null</K>)).toHaveLength(2){"\n})"}
        </CodeBlock>
      </div>

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>CI on every pull request (GitHub Actions)</H3>
        <div className="flex flex-col gap-3 rounded-[18px] border border-[#262B36] p-[22px]">
          <Pipeline job="check" steps={["Typecheck", "Tests with a Postgres 15 service", "Build"]} />
          <Pipeline job="e2e" steps={["Build", "Playwright Chromium", "Contract over HTTP", "E2E"]} />
          <p className="mb-0 mt-1 text-[15px] leading-[1.6] text-[#8A8F9B]">
            The HTTP suites start a fresh local Postgres, migrated and emptied each run; the reset refuses any non-localhost URL. The Playwright
            report is uploaded when a run fails.
          </p>
        </div>
      </div>

      <NextStopButton onClick={onNext}>Next stop: how it ships, and how it’s watched</NextStopButton>
    </StopSection>
  )
}
