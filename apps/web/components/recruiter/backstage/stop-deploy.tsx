import { cn } from "@/lib/utils"
import { RELEASE } from "./content"
import { ArchArrow, DefRow, Eyebrow, H3, Mono, NextStopButton, s, Shot, StopHeader, StopSection } from "./parts"

const SECURITY = [
  ["Edge", "Vercel Firewall, plus 120 requests a minute per client on public endpoints."],
  ["API", "JWTs verified locally against JWKS (ES256). Bearer header only, never cookies, so there’s no CSRF surface."],
  ["Domain", "Every owner and staff method takes an Actor and checks business and role in core, not the UI."],
  ["Database", "RLS on every table, scoped realtime policies, job functions in a non-exposed schema."],
]

/** The "Release ticket": a paper ticket with the deploy checklist and a VERIFIED stamp. */
function ReleaseTicket() {
  return (
    <div
      className={cn(s.rv, "flex flex-col gap-3 rounded-t-[6px] bg-white px-[22px] pb-7 pt-[26px] text-ink")}
      style={{
        WebkitMask: "radial-gradient(circle 6px at 8px 100%, transparent 96%, #000 100%) 0 0/16px 100% repeat-x",
        mask: "radial-gradient(circle 6px at 8px 100%, transparent 96%, #000 100%) 0 0/16px 100% repeat-x",
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-bold">Release ticket</span>
        <span className="rounded-full bg-lime px-2.5 py-[3px] text-[12px] font-bold">Every deploy</span>
      </div>
      <span aria-hidden="true" className="border-t-[1.5px] border-dashed border-[#C9CCD3]" />
      {RELEASE.map((r) => (
        <span key={r.t} className="flex gap-3 text-[15px] leading-[1.4]">
          <svg className="mt-px shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B8F2A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5 9-10" />
          </svg>
          <span>
            <b>{r.t}</b>
            <br />
            <span className="text-[13.5px] text-slate">{r.d}</span>
          </span>
        </span>
      ))}
      <span aria-hidden="true" className="border-t-[1.5px] border-dashed border-[#C9CCD3]" />
      <span className="flex items-center justify-between">
        <span className="text-[16px] font-bold">Status</span>
        <span className={cn(s.stamp, "inline-block rounded-[10px] border-[3px] border-indigo px-3 py-[5px] text-[15px] font-bold tracking-[0.08em] text-indigo")}>
          VERIFIED
        </span>
      </span>
    </div>
  )
}

export function StopDeploy({ cls, onNext }: { cls: string; onNext: () => void }) {
  return (
    <StopSection index={5} cls={cls} alt gap={48}>
      <StopHeader
        n="06"
        eyebrow="Stop 06 · Deployment, analytics & security"
        title="Deployed, observed and locked down."
        lead="Functions run in the same region as the database, every deploy is verified against production, and access is checked in four places."
      />

      <div className={cn(s.rv, "flex flex-col gap-3.5")}>
        <H3>Production topology</H3>
        <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1.5fr)_28px_minmax(0,1fr)] items-stretch gap-2.5 max-[960px]:grid-cols-1">
          <div className="flex flex-col gap-2 rounded-2xl border border-[#262B36] p-[18px]">
            <Eyebrow>Ship</Eyebrow>
            <span className="text-[15px] leading-[1.5]">Pull request → CI and a Vercel preview → merge to main → deploy</span>
            <span className="text-[14px] leading-[1.5] text-[#8A8F9B]">
              Migrations are created locally and applied with <Mono className="text-[12.5px]">migrate deploy</Mono>.
            </span>
          </div>
          <ArchArrow />
          <div className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-lime p-[18px]">
            <Eyebrow className={s.lime}>Run · Seoul</Eyebrow>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                ["Vercel functions", "icn1"],
                ["Supabase Postgres", "ap-northeast-2"],
              ].map(([name, region]) => (
                <span key={name} className="flex flex-col gap-0.5 rounded-xl bg-[#161A22] p-3">
                  <span className="text-[15px] font-semibold">{name}</span>
                  <Mono className="text-[12px] text-[#8A8F9B]">{region}</Mono>
                </span>
              ))}
            </div>
            <span className="text-[14px] leading-[1.5] text-on-dark">
              Pinned to the database’s region to cut round-trip time per query. pg_cron calls back into the functions every minute.
            </span>
          </div>
          <ArchArrow />
          <div className="flex flex-col gap-2 rounded-2xl border border-[#262B36] p-[18px]">
            <Eyebrow>Watch</Eyebrow>
            <span className="text-[15px] leading-[1.5]">
              <b>Sentry</b> on server, edge and browser, 10% trace sampling
            </span>
            <span className="text-[15px] leading-[1.5]">
              <b>Vercel Web Analytics</b> in the root layout
            </span>
            <span className="text-[15px] leading-[1.5]">
              <b>Health ping</b> from GitHub Actions every 3 days
            </span>
          </div>
        </div>
      </div>

      <div className={cn(s.rv, "flex flex-col gap-[18px]")}>
        <H3>Monitoring, from the live dashboards</H3>
        <figure className="m-0 grid grid-cols-[minmax(0,0.7fr)_minmax(0,1.6fr)] items-start gap-8 max-[960px]:grid-cols-1">
          <figcaption className="flex flex-col gap-2.5 pt-1">
            <Eyebrow>Sentry · error tracking</Eyebrow>
            <span className="text-[20px] font-semibold leading-[1.35]">The deploy-verification test error, captured from production.</span>
            <span className="text-[15px] leading-[1.6] text-[#8A8F9B]">
              A deliberately failing route, called once after deploy. It arrives as an unhandled error, through Next.js’s{" "}
              <Mono className="text-[13px]">onRequestError</Mono> hook, with a readable stack trace pointing at the exact source line.
            </span>
          </figcaption>
          <div className="flex flex-col gap-3">
            <Shot
              src="sentry-issues.png"
              width={1676}
              height={200}
              alt="Sentry issue feed for the easyq project: one unresolved SentryExampleAPIError on GET /api/sentry-example-api, first seen 19 hours ago"
            />
            <Shot
              src="sentry-trace.png"
              width={1320}
              height={370}
              alt="Sentry stack trace for the error, showing apps/web/app/api/sentry-example-api/route.ts line 15 and the mechanism auto.function.nextjs.on_request_error"
            />
          </div>
        </figure>
        <div className="grid grid-cols-2 gap-6 max-[960px]:grid-cols-1">
          <figure className="m-0 flex flex-col gap-2.5">
            <Shot
              src="vercel-analytics.png"
              width={1676}
              height={530}
              alt="Vercel Web Analytics for easyq: visitors, page views and bounce rate, with a daily visitors chart from Dec 3 to Dec 10"
            />
            <figcaption className="text-[14px] leading-[1.5] text-[#8A8F9B]">
              <b className="text-[#D6D9DF]">Vercel Web Analytics</b> on the live site since launch.
            </figcaption>
          </figure>
          <figure className="m-0 flex flex-col gap-2.5">
            <Shot
              src="vercel-firewall.png"
              width={1658}
              height={410}
              alt="Vercel Firewall: firewall active with system mitigations on, about 2,500 requests allowed in the past day"
            />
            <figcaption className="text-[14px] leading-[1.5] text-[#8A8F9B]">
              <b className="text-[#D6D9DF]">Vercel Firewall</b> active, with system mitigations on, over the past day.
            </figcaption>
          </figure>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-start gap-10 max-[960px]:grid-cols-1">
        <ReleaseTicket />

        <div className={cn(s.rv, "flex flex-col gap-3.5")} style={{ animationDelay: ".06s" }}>
          <H3>Security, outside in</H3>
          <div className="flex flex-col border-t border-[#262B36]">
            {SECURITY.map(([layer, text]) => (
              <DefRow
                key={layer}
                cols="110px minmax(0,1fr)"
                label={layer}
                className="gap-5 py-4"
                hover={false}
                textClass="text-[15px] leading-[1.6] text-on-dark"
              >
                {text}
              </DefRow>
            ))}
          </div>
          <p className="m-0 text-[15px] leading-[1.6] text-[#8A8F9B]">
            The demo is public, so its sessions are minted on the server, destructive actions return{" "}
            <Mono className="text-[13px]">DEMO_LOCKED</Mono>, and everything resets nightly.
          </p>
        </div>
      </div>

      <NextStopButton onClick={onNext}>Last stop: the decisions behind all of this, and what’s next</NextStopButton>
    </StopSection>
  )
}
