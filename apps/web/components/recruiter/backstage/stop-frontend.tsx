import { cn } from "@/lib/utils"
import { C, CodeBlock, DefRow, Eyebrow, H3, K, Mono, NextStopButton, Pill, S, s, Shot, StopHeader, StopSection } from "./parts"

const m14 = "text-[14px]"

export function StopFrontend({ cls, onNext }: { cls: string; onNext: () => void }) {
  return (
    <StopSection index={2} cls={cls}>
      <StopHeader
        n="03"
        eyebrow="Stop 03 · Frontend engineering"
        title="24 pages, and not one queue rule among them."
        lead="Next.js 16 and React 19 in strict TypeScript, for customers, staff, owners and the TV. Pages never query the database for business data; they call one client generated from the API contract."
      />

      <div className={cn(s.rv, "grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] items-start gap-10 max-[960px]:grid-cols-1")}>
        <div className="flex flex-col gap-3.5 pt-1.5">
          <Eyebrow>Key pattern</Eyebrow>
          <H3 size={28} className="leading-[1.2]">
            Core decides the stage. The page only switches on it.
          </H3>
          <p className="m-0 text-[17px] leading-[1.65] text-on-dark">
            The customer screen has seven states. Instead of each component working out “is it almost my turn?”, core computes one{" "}
            <Mono className="text-[15px] text-indigo-300">stage</Mono> field and every screen reads it. Changing a rule never touches a
            component.
          </p>
          <Pill kind="implemented" className="self-start">
            Implemented
          </Pill>
        </div>
        <div className="flex flex-col gap-3.5">
          <CodeBlock file="packages/core/src/rules/customer.ts">
            <K>export function</K> ticketStage(ticket, position, almostTurnPosition): TicketStage {"{"}
            {"\n  "}
            <K>switch</K> (ticket.status) {"{"}
            {"\n    "}
            <K>case</K> <S>&quot;waiting&quot;</S>:{"\n      "}
            <K>return</K> position !== null &amp;&amp; position &lt;= almostTurnPosition ? <S>&quot;almost&quot;</S> : <S>&quot;waiting&quot;</S>
            {"\n    "}
            <K>case</K> <S>&quot;called&quot;</S>:{"\n      "}
            <K>return</K> ticket.checkedInAt ? <S>&quot;checked_in&quot;</S> : <S>&quot;your_turn&quot;</S>
            {"\n    "}
            <C>{"// serving, served, missed, no_show, left …"}</C>
            {"\n  }\n}"}
          </CodeBlock>
          <CodeBlock file="apps/web/app/ticket/[token]/page.tsx">
            <K>switch</K> (ticket.stage) {"{"}
            {"\n  "}
            <K>case</K> <S>&quot;waiting&quot;</S>:{"    "}
            <K>return</K> {"<WaitingScreen ticket={ticket} … />"}
            {"\n  "}
            <K>case</K> <S>&quot;almost&quot;</S>:{"     "}
            <K>return</K> {"<AlmostScreen ticket={ticket} onMoveBack={moveBack} … />"}
            {"\n  "}
            <K>case</K> <S>&quot;your_turn&quot;</S>:{"  "}
            <K>return</K> {"<YourTurnScreen ticket={ticket} onCheckIn={checkIn} />"}
            {"\n  "}
            <K>case</K> <S>&quot;checked_in&quot;</S>: <K>return</K> {"<CheckedInScreen ticket={ticket} />"}
            {"\n  "}
            <C>{"// missed, served, left …"}</C>
            {"\n}"}
          </CodeBlock>
        </div>
      </div>

      <div className={cn(s.rv, "grid grid-cols-2 items-start gap-10 max-[960px]:grid-cols-1")}>
        <div className="flex flex-col gap-3.5">
          <Eyebrow>Live updates</Eyebrow>
          <H3 className="leading-[1.25]">Signals tell the page to look again. They never carry the data.</H3>
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-[16px] leading-[1.55] text-[#D6D9DF]">
            {[
              "A database trigger sends an empty “changed” signal.",
              "The hook waits 250 ms, so a burst becomes one request.",
              "It re-fetches through the API, where permissions live.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className={cn(s.mono, s.lime, "pt-[3px] text-[13px]")}>{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          <p className="m-0 text-[15px] leading-[1.6] text-[#8A8F9B]">Measured on the ticket page: polling went from every 5 s to one request in 14 s.</p>
        </div>
        <CodeBlock file="apps/web/hooks/use-signals.ts">
          <C>{"/** Poll this often while realtime signals are flowing: only a safety net. */"}</C>
          {"\n"}
          <K>export const</K> FALLBACK_POLL_MS = 30_000{"\n"}
          <C>{"/** Poll this often without realtime (not configured, or the channel failed). */"}</C>
          {"\n"}
          <K>export const</K> FAST_POLL_MS = 5_000{"\n"}
          <C>{"/** Several changes in a burst (call next touches two tickets) become one re-fetch. */"}</C>
          {"\n"}
          <K>const</K> DEBOUNCE_MS = 250
        </CodeBlock>
      </div>

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>Next.js features in use, and where</H3>
        <div className="flex flex-col border-t border-[#262B36]">
          <DefRow cols="240px minmax(0,1fr)" label="App Router layouts">
            Dashboard and counter layouts wrap their screens in an auth and role guard.
          </DefRow>
          <DefRow cols="240px minmax(0,1fr)" label="Route Handlers">
            35 files implement <Mono className={m14}>/api/v1</Mono>. Each is one <Mono className={m14}>route()</Mono> call (stop 04).
          </DefRow>
          <DefRow cols="240px minmax(0,1fr)" label="Catch-all route">
            <Mono className={m14}>[...rest]</Mono> answers 501 for contract endpoints not built yet, and 404 in the shared error shape.
          </DefRow>
          <DefRow cols="240px minmax(0,1fr)" label="Manifest and metadata">
            An installable PWA with no <Mono className={m14}>start_url</Mono>, so a home-screen icon reopens its own ticket.
          </DefRow>
          <DefRow cols="240px minmax(0,1fr)" label="Instrumentation">
            Sentry starts per runtime (Node, Edge, browser) with <Mono className={m14}>onRequestError</Mono> capture.
          </DefRow>
          <DefRow cols="240px minmax(0,1fr)" label="next.config">
            Transpiles five workspace packages. The build type-checks and never ignores errors.
          </DefRow>
          <DefRow cols="240px minmax(0,1fr)" label="Production builds for QA">
            Every UI check and the e2e suite run on <Mono className={m14}>next build</Mono> + <Mono className={m14}>next start</Mono>, the
            artefact Vercel ships.
          </DefRow>
        </div>
      </div>

      <figure className={cn(s.rv, "m-0 flex flex-col gap-3")}>
        <Shot
          src="owner-overview.png"
          width={1440}
          height={900}
          alt="Owner overview for City Clinic: served today, average wait, no-shows, waiting now, a customers-per-hour bar chart, live counter status, ratings and wait against target"
        />
        <figcaption className="text-[14px] leading-[1.5] text-[#8A8F9B]">
          Owner overview in the City Clinic demo, from production. The hourly chart reads two months of history generated through the real
          services (stop 07).
        </figcaption>
      </figure>

      <NextStopButton onClick={onNext}>Next stop: where the rules actually live</NextStopButton>
    </StopSection>
  )
}
