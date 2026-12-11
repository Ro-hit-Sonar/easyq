import { cn } from "@/lib/utils"
import { ArchArrow, C, CodeBlock, DefRow, Eyebrow, H3, K, Mono, NextStopButton, Pill, S, s, Shot, StopHeader, StopSection } from "./parts"

const box = "rounded-[14px] border border-[#262B36]"

/** Lime-dotted vertical timeline used for "one request, end to end". */
function Timeline({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="m-0 flex list-none flex-col border-l border-[#262B36] p-0">
      {items.map((item, i) => (
        <li key={i} className={cn("relative pl-[22px] text-[16px] leading-[1.55] text-[#D6D9DF]", i < items.length - 1 && "pb-4")}>
          <span className="absolute -left-[5px] top-[7px] h-[9px] w-[9px] rounded-full bg-lime" />
          {item}
        </li>
      ))}
    </ol>
  )
}

export function StopBackend({ cls, onNext }: { cls: string; onNext: () => void }) {
  return (
    <StopSection index={3} cls={cls} alt gap={48}>
      <StopHeader
        n="04"
        eyebrow="Stop 04 · Backend & database"
        title="The rules live in a core that has never heard of Next.js."
        lead="Business logic sits in a framework-free package behind interfaces. The API is a typed contract, and anything that must hold under concurrency is enforced by Postgres."
      />

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>Architecture: ports and adapters in a pnpm + Turborepo monorepo</H3>
        <div className="flex flex-col gap-2.5">
          <div className={cn(box, "flex flex-wrap items-baseline gap-x-4 gap-y-2.5 px-[18px] py-3.5")}>
            <Mono className="text-[15px] text-indigo-300">packages/contracts</Mono>
            <span className="text-[15px] text-on-dark">zod schemas for every request and response, the error shape and the endpoint table.</span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1.25fr)_28px_minmax(0,1fr)] items-stretch gap-2.5 max-[960px]:grid-cols-1">
            <div className="flex flex-col gap-2.5">
              <div className={cn(box, "flex flex-col gap-1.5 px-[18px] py-4")}>
                <span className="flex items-center justify-between gap-2">
                  <Mono className="text-[15px]">apps/web</Mono>
                  <Pill kind="implemented">Live</Pill>
                </span>
                <span className="text-[14px] leading-[1.5] text-on-dark">Next.js pages, the API client, route handlers of 15 lines or fewer.</span>
              </div>
              <div className="flex flex-col gap-1.5 rounded-[14px] border-[1.5px] border-dashed border-[#3A3F4B] px-[18px] py-4">
                <span className="flex items-center justify-between gap-2">
                  <Mono className="text-[15px]">NestJS app</Mono>
                  <Pill kind="planned">Planned</Pill>
                </span>
                <span className="text-[14px] leading-[1.5] text-on-dark">Same core, contracts and auth, unchanged.</span>
              </div>
            </div>
            <ArchArrow />
            <div className="flex flex-col gap-2.5 rounded-[18px] bg-lime p-5 text-ink">
              <Mono className="text-[16px] font-medium">packages/core</Mono>
              <span className="text-[15px] leading-[1.5]">14 services and pure rule functions. Imports nothing from Next, React, Prisma or Supabase.</span>
              <span className="mt-1 text-[12px] font-bold uppercase tracking-[0.12em]">Ports it depends on</span>
              <Mono className="text-[13px] leading-[1.7]">Clock · IdGenerator · Random · Logger · PushSender · AuthVerifier · repositories</Mono>
            </div>
            <ArchArrow />
            <div className="flex flex-col gap-2.5">
              {[
                ["packages/db", "Prisma repositories, SQL migrations"],
                ["packages/auth", "JWT verification (JWKS, ES256)"],
                ["packages/push", "Web Push (VAPID)"],
              ].map(([pkg, what]) => (
                <div key={pkg} className={cn(box, "flex flex-col gap-1 px-[18px] py-3.5")}>
                  <Mono className="text-[15px]">{pkg}</Mono>
                  <span className="text-[14px] text-on-dark">{what}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="mb-0 mt-1 text-[15px] leading-[1.6] text-[#8A8F9B]">
            The same services run on in-memory repositories (unit tests, zero-config dev), Postgres (integration tests) and Supabase
            (production). Choosing between them is one line.
          </p>
        </div>
      </div>

      <div className={cn(s.rv, "grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)] items-start gap-10 max-[960px]:grid-cols-1")}>
        <div className="flex flex-col gap-4">
          <Eyebrow>One request, end to end</Eyebrow>
          <H3 size={28} className="leading-[1.2]">
            What happens when a counter presses “Call next”
          </H3>
          <Timeline
            items={[
              <>
                <b>Contract</b> declares the path, access level and schemas.
              </>,
              <>
                <b>route()</b> checks access, validates input, calls the service, validates the response and maps errors.
              </>,
              <>
                <b>TicketService</b> checks the counter is active, not paused and serves this queue.
              </>,
              <>
                <b>Repository</b> claims the head of the line in one transaction.
              </>,
              <>
                <b>Triggers</b> signal the change and write the audit row.
              </>,
            ]}
          />
          <p className="m-0 text-[15px] leading-[1.6] text-[#8A8F9B]">
            A reply that breaks its schema becomes a 500 reported to Sentry, never a malformed payload. Errors share one shape:{" "}
            <Mono className="text-[13px] text-[#D6D9DF]">{"{ error: { code, message } }"}</Mono>.
          </p>
        </div>
        <div className="flex flex-col gap-3.5">
          <CodeBlock file="packages/contracts/src/endpoints.ts">
            callNext: endpoint({"{"} method: <S>&quot;POST&quot;</S>, path: <S>&quot;/v1/queues/:id/call-next&quot;</S>, access: <S>&quot;staff&quot;</S>,
            {"\n  "}params: Q.QueueParams, body: Q.CallNextBody, response: Q.CallNextResponse {"}"}),
          </CodeBlock>
          <CodeBlock file="apps/web/app/api/v1/queues/[id]/call-next/route.ts">
            <K>export const</K> POST = route(endpoints.callNext, <K>async</K> ({"{"} services, actor, input {"}"}) =&gt; ({"{"}
            {"\n  "}ticket: <K>await</K> services.tickets.callNext(actor(), input.params.id, input.body),{"\n}))"}
          </CodeBlock>
          <CodeBlock file="packages/db/src/prisma/repositories.ts · claimNext">
            <K>SELECT</K> id <K>FROM</K> tickets{"\n"}
            <K>WHERE</K> queue_id = ${"{"}queueId{"}"} <K>AND</K> status = <S>&apos;waiting&apos;</S>
            {"\n"}
            <K>ORDER BY</K> joined_at, number{"\n"}
            <K>LIMIT</K> 1{"\n"}
            <K>FOR UPDATE SKIP LOCKED</K>
          </CodeBlock>
        </div>
      </div>

      <div className={cn(s.rv, "grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start gap-10 max-[960px]:grid-cols-1")}>
        <div className="flex flex-col gap-[18px]">
          <Eyebrow>Database schema</Eyebrow>
          <H3 size={28} className="leading-[1.2]">
            Position is never stored. The index is the line.
          </H3>
          <p className="m-0 text-[16px] leading-[1.65] text-on-dark">
            Moving back or transferring rewrites <Mono className="text-[14px]">joinedAt</Mono>, so nobody else’s place needs updating. Numbers
            are unique per queue per day, in the business’s own time zone. RLS is enabled on all 14 tables.
          </p>
          <CodeBlock file="packages/db/prisma/schema.prisma · Ticket (excerpt)">
            <K>model</K> Ticket {"{"}
            {"\n  token        String    @unique   "}
            <C>{"/// the customer's secret handle"}</C>
            {"\n  serviceDay   DateTime  @db.Date  "}
            <C>{"/// business time zone"}</C>
            {"\n  number       Int\n  status       String\n  joinedAt     DateTime  @db.Timestamptz(3)\n  replacedById String?             "}
            <C>{"/// no FK: history outlives deletes"}</C>
            {"\n\n  @@unique([queueId, serviceDay, number])\n  "}
            <C>{"/// The waiting line: position is this order, never a stored number."}</C>
            {"\n  @@index([queueId, status, joinedAt, number])\n}"}
          </CodeBlock>
        </div>
        <figure className="m-0 flex flex-col gap-2.5">
          <Shot
            src="schema.png"
            width={652}
            height={990}
            alt="Supabase schema diagram of the production database: tickets, ticket_events, staff, counters, counter_queues, feedback, push_subscriptions, contacts, daily_stats, settings, demo_baselines and businesses, joined by foreign keys"
          />
          <figcaption className="text-[14px] leading-[1.5] text-[#8A8F9B]">The production schema, from Supabase’s schema visualiser.</figcaption>
        </figure>
      </div>

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>Scheduled jobs live in the database, not the app</H3>
        <div className="flex flex-col border-t border-[#262B36]">
          <DefRow cols="150px minmax(0,1fr)" label="every minute" labelClass={cn(s.mono, s.lime, "text-[14px]")} textClass="text-[#D6D9DF]">
            pg_cron → <Mono className="text-[14px]">easyq.tick()</Mono> → pg_net → the tick endpoint, secret read from Vault. Expires holds, calls
            the next person, sends alerts.
          </DefRow>
          <DefRow cols="150px minmax(0,1fr)" label="every 5 min" labelClass={cn(s.mono, "text-[14px] text-indigo-300")} textClass="text-[#D6D9DF]">
            Restores the shared demo logins if a visitor changed them.
          </DefRow>
          <DefRow cols="150px minmax(0,1fr)" label="03:00 IST" labelClass={cn(s.mono, "text-[14px] text-indigo-300")} textClass="text-[#D6D9DF]">
            Ends yesterday’s leftovers, writes <Mono className="text-[14px]">daily_stats</Mono>, anonymises tickets older than 90 days, resets the
            demo.
          </DefRow>
        </div>
        <p className="m-0 text-[15px] leading-[1.6] text-[#8A8F9B]">Because they run in Postgres, the jobs keep working whichever backend is deployed.</p>
      </div>

      <NextStopButton onClick={onNext}>Next stop: how I know these guarantees actually hold</NextStopButton>
    </StopSection>
  )
}
