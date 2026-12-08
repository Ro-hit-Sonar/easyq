"use client"

import Link from "next/link"
import { AdminMain, LoadState, PageTitle, Panel } from "@/components/admin/kit"
import { AppHeader } from "@/components/app-header"
import { useLive } from "@/hooks/use-live"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"

/** Limits of the Growth plan, shown as the usage bars' scale. */
const GROWTH = { queues: 5, counters: 10, staff: 15 }

const PLANS = [
  { name: "Starter", tag: "Free", price: "₹0", features: "1 queue · 1 counter · live ticket page · easyQ branding", border: "border-white" },
  { name: "Growth", tag: "Most popular", price: "₹2,499 / mo", features: "5 queues · 10 counters · web push alerts · TV display · reports", border: "border-ink", lime: true },
  { name: "Business", tag: "Talk to us", price: "Custom", features: "Many locations · unlimited counters · display screens · priority support", border: "border-white" },
]

export default function BillingPage() {
  const { data, connection } = useLive(async () => {
    const [queues, counters, staff] = await Promise.all([api.queues.list(), api.counters.list(), api.staff.list()])
    return { queues: queues.queues.length, counters: counters.counters.length, staff: staff.staff.length }
  }, 60_000)

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AppHeader active="Billing" />
      <AdminMain>
        <PageTitle>Plan and billing</PageTitle>
        <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
          <section className="flex flex-col gap-3 rounded-panel bg-graphite p-[26px] text-white">
            <span className="text-[0.875rem] text-[#B9BDC7]">Current plan</span>
            <span className="text-[2.5rem] font-semibold leading-none">Free beta</span>
            <span className="text-[1.0625rem]">Everything is free while easyQ is in beta. No card on file.</span>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href="/pricing" className="flex h-11 items-center rounded-full bg-lime px-[18px] text-[0.9375rem] font-semibold text-ink">
                See plans
              </Link>
              <Link href="/contact" className="flex h-11 items-center rounded-full bg-[#2E3139] px-[18px] text-[0.9375rem] font-semibold">
                Talk to us
              </Link>
            </div>
          </section>

          <Panel className="flex flex-col gap-4 p-[26px]">
            <h2 className="text-lg font-semibold">Usage</h2>
            {!data ? (
              <LoadState connection={connection} label="usage" />
            ) : (
              <>
                <Usage label="Queues" used={data.queues} of={GROWTH.queues} />
                <Usage label="Counters" used={data.counters} of={GROWTH.counters} />
                <Usage label="Team members" used={data.staff} of={GROWTH.staff} />
                <p className="text-[0.8125rem] text-slate">Shown against the Growth plan’s limits. Nothing is capped during the beta.</p>
              </>
            )}
          </Panel>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          {PLANS.map((p) => (
            <section key={p.name} className={cn("flex flex-col gap-2 rounded-panel border-2 bg-white p-6", p.border)}>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-semibold">{p.name}</h3>
                <span className={cn("rounded-full px-2.5 py-[3px] text-xs font-semibold", p.lime ? "bg-lime" : "bg-surface")}>{p.tag}</span>
              </div>
              <span className="text-[1.75rem] font-semibold">{p.price}</span>
              <p className="text-[0.875rem] leading-normal text-[#3A3E46]">{p.features}</p>
            </section>
          ))}
        </div>
      </AdminMain>
    </div>
  )
}

function Usage({ label, used, of }: { label: string; used: number; of: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between text-[0.875rem]">
        <span className="font-semibold">{label}</span>
        <span className="text-slate">
          {used} of {of}
        </span>
      </div>
      <span className="h-2.5 overflow-hidden rounded-full bg-surface" aria-hidden="true">
        <span className="block h-full rounded-full bg-indigo" style={{ width: `${Math.min(100, (used / of) * 100)}%` }} />
      </span>
    </div>
  )
}
