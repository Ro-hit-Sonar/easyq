"use client"

import { useState } from "react"
import type { AnalyticsOverview, AnalyticsRange } from "@easyq/contracts"
import { AdminMain, LoadState, PageTitle, Panel, Pill } from "@/components/admin/kit"
import { AppHeader } from "@/components/app-header"
import { useLive } from "@/hooks/use-live"
import { api } from "@/lib/api-client"
import { formatHour } from "@/lib/staff-format"
import { cn } from "@/lib/utils"

const RANGES: { value: AnalyticsRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Week" },
  { value: "30d", label: "Month" },
]
const PERIOD: Record<AnalyticsRange, string> = { today: "today", "7d": "this week", "30d": "this month" }
const NEGATIVE_TAGS = new Set(["Took too long", "Confusing"])

/** "vs last Thursday" for today, "vs the week before" otherwise. */
function versus(range: AnalyticsRange): string {
  if (range === "today") return `vs last ${new Date().toLocaleDateString("en-IN", { weekday: "long" })}`
  return range === "7d" ? "vs the week before" : "vs the month before"
}

export default function OverviewPage() {
  const [range, setRange] = useState<AnalyticsRange>("today")
  const { data, connection } = useLive(() => api.insights.overview({ range }).then((r) => r.overview), 15_000, [range])

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AppHeader active="Overview" />
      <AdminMain>
        <PageTitle
          aside={
            <div role="group" aria-label="Period" className="flex gap-1 rounded-full bg-white p-1 text-[0.875rem]">
              {RANGES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={range === r.value}
                  onClick={() => setRange(r.value)}
                  className={cn("rounded-full px-4 py-[7px]", range === r.value ? "bg-graphite text-white" : "text-ink hover:bg-surface")}
                >
                  {r.label}
                </button>
              ))}
            </div>
          }
        >
          {range === "today" ? `Today at ${data?.businessName ?? "your business"}` : `${RANGES.find((r) => r.value === range)!.label} at ${data?.businessName ?? "your business"}`}
        </PageTitle>

        {!data || data.range !== range ? (
          <LoadState connection={connection === "error" ? "error" : "loading"} label="the overview" />
        ) : (
          <Overview o={data} />
        )}
      </AdminMain>
    </div>
  )
}

function Overview({ o }: { o: AnalyticsOverview }) {
  const servedDelta = o.served - o.previous.served
  const waitDelta = o.avgWaitMinutes !== null && o.previous.avgWaitMinutes !== null ? o.avgWaitMinutes - o.previous.avgWaitMinutes : null
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label={o.range === "today" ? "Served today" : `Served ${PERIOD[o.range]}`}
          value={o.served}
          delta={`${servedDelta >= 0 ? "+" : ""}${servedDelta} ${versus(o.range)}`}
          good={servedDelta >= 0}
        />
        <Kpi
          label="Average wait"
          value={o.avgWaitMinutes === null ? "—" : `${o.avgWaitMinutes} min`}
          delta={
            waitDelta === null
              ? "Not enough data to compare"
              : waitDelta === 0
                ? "Same as before"
                : `${Math.abs(waitDelta)} min ${waitDelta < 0 ? "faster" : "slower"}`
          }
          good={waitDelta !== null && waitDelta <= 0}
        />
        <Kpi label="No-shows" value={`${o.noShowRate}%`} delta={`${o.noShows} ${o.noShows === 1 ? "ticket" : "tickets"}`} />
        <Kpi label="Waiting now" value={o.waitingNow} delta={`Across ${o.openQueues} open ${o.openQueues === 1 ? "queue" : "queues"}`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <PerHour hours={o.customersPerHour} />
        <LiveNow o={o} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Rating o={o} />
        <WaitTarget o={o} />
      </div>
    </div>
  )
}

function Kpi({ label, value, delta, good }: { label: string; value: React.ReactNode; delta: string; good?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-white px-5 py-[18px]">
      <span className="text-[0.875rem] text-slate">{label}</span>
      <span className="text-[2rem] font-semibold tracking-[-0.01em]">{value}</span>
      <span className={cn("text-[0.8125rem]", good ? "text-[#3B4A00]" : "text-slate")}>{delta}</span>
    </div>
  )
}

function PerHour({ hours }: { hours: AnalyticsOverview["customersPerHour"] }) {
  const busy = hours.filter((h) => h.count > 0).map((h) => h.hour)
  const from = Math.min(8, ...busy)
  const to = Math.max(17, ...busy)
  const shown = hours.filter((h) => h.hour >= from && h.hour <= to)
  const max = Math.max(1, ...shown.map((h) => h.count))
  const total = shown.reduce((s, h) => s + h.count, 0)
  return (
    <Panel className="flex h-[340px] flex-col gap-4">
      <h2 className="text-lg font-semibold">Customers per hour</h2>
      {total === 0 ? (
        <p className="flex flex-1 items-center justify-center text-[0.9375rem] text-slate">Nobody has joined in this period yet.</p>
      ) : (
        <>
          <div className="flex flex-1 items-end gap-2.5 border-b border-[#ECECEC]" role="img" aria-label={`Busiest hour ${formatHour(shown.reduce((a, b) => (b.count > a.count ? b : a)).hour)}`}>
            {shown.map((h) => {
              const pct = (h.count / max) * 100
              return (
                <span
                  key={h.hour}
                  title={`${formatHour(h.hour)}: ${h.count}`}
                  className={cn("flex-1 rounded-t-[6px]", pct >= 80 ? "bg-indigo" : pct >= 55 ? "bg-indigo-300" : "bg-indigo-200")}
                  style={{ height: `${Math.max(pct, h.count ? 4 : 0)}%` }}
                />
              )
            })}
          </div>
          <div className="flex justify-between text-xs text-slate">
            {shown.filter((_, i) => i % 2 === 0).map((h) => (
              <span key={h.hour}>{formatHour(h.hour)}</span>
            ))}
          </div>
        </>
      )}
    </Panel>
  )
}

function LiveNow({ o }: { o: AnalyticsOverview }) {
  const rows = [
    ...o.liveCounters.map((c) => ({
      key: c.counterId,
      name: c.name,
      detail: c.nowServing ? `${c.nowServing}${c.staffName ? ` · ${c.staffName.split(" ")[0]}` : ""}` : (c.staffName ?? "No one assigned"),
      tone: c.status,
    })),
    ...o.liveQueues.map((q) => ({ key: q.queueId, name: q.name, detail: `${q.waiting} waiting`, tone: q.status })),
  ]
  return (
    <section className="flex h-[340px] flex-col gap-3 rounded-panel bg-graphite px-6 py-[22px] text-white">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Live now</h2>
        <span className="flex items-center gap-1.5 text-[0.8125rem] text-lime">
          <span className="h-2 w-2 animate-pulse rounded-full bg-lime" aria-hidden="true" /> Updating
        </span>
      </div>
      <ul className="flex flex-col gap-2 overflow-y-auto pr-1">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 rounded-[14px] bg-[#2A2D35] px-3 py-2.5">
            <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{r.name}</span>
            <span className="truncate text-[0.8125rem] text-[#B9BDC7]">{r.detail}</span>
            <Pill tone={r.tone} />
          </li>
        ))}
        {rows.length === 0 && <li className="text-[0.9375rem] text-[#B9BDC7]">Add services and counters to see them here.</li>}
      </ul>
    </section>
  )
}

function Rating({ o }: { o: AnalyticsOverview }) {
  const max = Math.max(1, ...o.rating.tags.map((t) => t.count))
  return (
    <Panel className="flex flex-wrap items-center gap-7">
      <div className="flex flex-col gap-0.5">
        <span className="text-[0.875rem] text-slate">Customer rating</span>
        <span className="text-5xl font-semibold tracking-[-0.02em]">{o.rating.average?.toFixed(1) ?? "—"}</span>
        <span className="text-[0.8125rem] text-slate">
          from {o.rating.count} {o.rating.count === 1 ? "rating" : "ratings"} {PERIOD[o.range]}
        </span>
      </div>
      <div className="flex min-w-[220px] flex-1 flex-col gap-2">
        {o.rating.tags.length === 0 && <p className="text-[0.875rem] text-slate">Tags customers pick after their visit show up here.</p>}
        {o.rating.tags.slice(0, 5).map((t) => (
          <div key={t.tag} className="flex items-center gap-2.5 text-[0.8125rem]">
            <span className="w-[110px] shrink-0">{t.tag}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
              <span
                className={cn("block h-full rounded-full", NEGATIVE_TAGS.has(t.tag) ? "bg-[#F2A99E]" : "bg-lime")}
                style={{ width: `${(t.count / max) * 100}%` }}
              />
            </span>
            <span className="w-[30px] text-right text-slate">{t.count}</span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function WaitTarget({ o }: { o: AnalyticsOverview }) {
  const avg = o.avgWaitMinutes
  const scale = Math.max(o.targetWaitMinutes, avg ?? 0)
  const under = avg !== null && avg <= o.targetWaitMinutes
  return (
    <Panel className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">Wait time vs your target</h2>
        <span className="text-[0.875rem] text-slate">Target {o.targetWaitMinutes} min</span>
      </div>
      <div className="relative h-3.5 rounded-full bg-surface" aria-hidden="true">
        <span
          className={cn("block h-full rounded-full", under ? "bg-lime" : "bg-[#F2A99E]")}
          style={{ width: `${avg === null ? 0 : (avg / scale) * 100}%` }}
        />
        <span className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-ink" style={{ left: `calc(${(o.targetWaitMinutes / scale) * 100}% - 2px)` }} />
      </div>
      <p className="text-[0.9375rem]">
        {avg === null ? (
          "No one has been called in this period yet."
        ) : (
          <>
            Average wait is <strong>{avg} min</strong>, {under ? (avg <= o.targetWaitMinutes * 0.7 ? "well under target." : "under target.") : "over your target."}
            {o.peakWait && o.peakWait.minutes > 0 && ` Peak at ${formatHour(o.peakWait.hour)} reached ${o.peakWait.minutes} min.`}
          </>
        )}
      </p>
    </Panel>
  )
}
