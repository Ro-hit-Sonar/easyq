"use client"

import { useState } from "react"
import type { Counter, Queue } from "@easyq/contracts"
import { Download, Loader2, Printer } from "lucide-react"
import { AdminMain, LoadState } from "@/components/admin/kit"
import { AppHeader } from "@/components/app-header"
import { EasyQMark } from "@/components/easyq-logo"
import { useLive } from "@/hooks/use-live"
import { useOrigin, useQr } from "@/hooks/use-qr"
import { api, errorMessage } from "@/lib/api-client"
import { posterFileName, renderPoster, saveDataUrl } from "@/lib/poster"
import { cn } from "@/lib/utils"

/** Posters and signs for the venue (Printables frame). The QR and names come from the business. */
export default function PrintablesPage() {
  const origin = useOrigin()
  const { data, connection } = useLive(async () => {
    const [biz, counters, queues] = await Promise.all([api.business.get(), api.counters.list(), api.queues.list()])
    return { business: biz.business, counters: counters.counters, queues: queues.queues as Queue[] }
  }, 60_000)

  const joinUrl = data && origin ? `${origin}/v/${data.business.slug}` : null
  const qr = useQr(joinUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const download = async () => {
    if (!data || !joinUrl) return
    setBusy(true)
    setError(null)
    try {
      saveDataUrl(await renderPoster(data.business.name, joinUrl), posterFileName(data.business.slug))
    } catch (e) {
      setError(errorMessage(e, "Couldn’t make the poster image"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface text-ink">
      <div className="print:hidden">
        <AppHeader active="Settings" />
      </div>
      <AdminMain>
        <div className="flex flex-wrap items-end justify-between gap-4 py-10 print:hidden">
          <div className="flex max-w-[640px] flex-col gap-3">
            <h1 className="text-[2.25rem] font-normal tracking-[-0.02em] sm:text-5xl">Printables</h1>
            <p className="text-lg leading-[1.45]">
              Made for your business from setup. <span className="text-[#63676F]">Print them, or download the poster as an image.</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void download()}
              disabled={!joinUrl || busy}
              className="flex h-12 items-center gap-2 rounded-full bg-ink px-5 text-[0.9375rem] font-semibold text-white disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download poster
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-12 items-center gap-2 rounded-full bg-white px-5 text-[0.9375rem] font-semibold"
            >
              <Printer className="h-4 w-4" /> Print all
            </button>
          </div>
        </div>
        {error && (
          <p className="mb-4 rounded-card bg-error px-5 py-4 text-[#8A2418] print:hidden" role="alert">
            {error}
          </p>
        )}

        {!data ? (
          <LoadState connection={connection} label="your printables" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:block">
            <Sheet name="Wall poster" size="A4 · 210 × 297 mm">
              <WallPoster businessName={data.business.name} qr={qr} link={joinUrl?.replace(/^https?:\/\//, "") ?? ""} />
            </Sheet>
            <Sheet name="Table stand" size="100 × 150 mm, folds to stand">
              <TableStand qr={qr} />
            </Sheet>
            {data.counters.map((c) => (
              <Sheet key={c.id} name={`Counter sign · ${c.name}`} size="A5 landscape">
                <CounterSign businessName={data.business.name} counter={c} queues={data.queues} />
              </Sheet>
            ))}
            <Sheet name="Window sticker" size="150 mm round">
              <Sticker />
            </Sheet>
          </div>
        )}
      </AdminMain>
    </div>
  )
}

function Sheet({ name, size, children }: { name: string; size: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-[18px] rounded-panel bg-mist px-6 py-8 print:mb-0 print:break-after-page print:rounded-none print:bg-white print:p-0">
      {children}
      <figcaption className="text-center print:hidden">
        <p className="font-semibold">{name}</p>
        <p className="text-[0.8125rem] text-slate">{size}</p>
      </figcaption>
    </figure>
  )
}

function Qr({ src, className }: { src: string | null; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="QR code to join the queue" className={cn("aspect-square w-full", className)} />
  ) : (
    <span className={cn("block aspect-square w-full animate-pulse bg-surface", className)} />
  )
}

function WallPoster({ businessName, qr, link }: { businessName: string; qr: string | null; link: string }) {
  return (
    <div className="flex aspect-[210/297] w-full max-w-[260px] flex-col items-center gap-3.5 rounded-[10px] bg-lime p-6 text-center print:max-w-none print:w-[190mm] print:rounded-none">
      <span className="flex items-center gap-1.5 text-[0.9375rem] font-semibold">
        <EasyQMark className="h-[18px] w-[18px]" strokeWidth={3.6} /> easyQ
      </span>
      <p className="text-2xl font-semibold leading-[1.05] print:text-6xl">Skip the line at {businessName}</p>
      <span className="w-[62%] rounded-lg bg-white p-2">
        <Qr src={qr} />
      </span>
      <p className="text-[0.8125rem] font-semibold print:text-3xl">Scan to join the queue</p>
      <p className="mt-auto break-all text-[0.6875rem] print:text-xl">No app needed · {link}</p>
    </div>
  )
}

function TableStand({ qr }: { qr: string | null }) {
  return (
    <div className="flex w-full max-w-[240px] flex-col items-center print:max-w-[100mm]">
      <div className="flex aspect-[100/150] w-full flex-col items-center gap-3 rounded-[10px_10px_4px_4px] bg-white p-[18px] text-center">
        <p className="text-xl font-semibold leading-tight">Waiting? Join from your seat</p>
        <span className="w-[70%] rounded-lg bg-surface p-1.5">
          <Qr src={qr} className="mix-blend-multiply" />
        </span>
        <span className="mt-auto rounded-full bg-lime px-3 py-1.5 text-xs font-semibold">We’ll alert you when it’s your turn</span>
      </div>
      <span className="h-3 w-4/5 rounded-b-lg bg-[#B5B5B5] print:hidden" aria-hidden="true" />
    </div>
  )
}

function CounterSign({ businessName, counter, queues }: { businessName: string; counter: Counter; queues: Queue[] }) {
  const served = queues.filter((q) => counter.queueIds.includes(q.id))
  const number = counter.name.match(/(\d+)\s*$/)?.[1]
  const label = number ? counter.name.slice(0, counter.name.length - number.length).trim() : counter.name
  return (
    <div className="flex aspect-[210/148] w-full max-w-[280px] flex-col justify-between rounded-[10px] bg-ink p-[22px] text-white print:max-w-none print:w-[200mm]">
      <div className="flex items-center justify-between">
        <span className="text-[0.8125rem] text-[#B9BDC7]">{businessName}</span>
        <EasyQMark className="h-[22px] w-[22px] text-white" dot="lime" />
      </div>
      <p className="text-5xl font-semibold leading-[0.95] tracking-[-0.03em] print:text-9xl">
        {label} {number && <span className="text-lime">{number}</span>}
      </p>
      <p className="text-[0.8125rem] text-[#B9BDC7] print:text-2xl">
        Serves tickets {served.map((q) => `${q.prefix} · ${q.name}`).join(", ") || "—"}
      </p>
    </div>
  )
}

function Sticker() {
  return (
    <div className="flex aspect-square w-full max-w-[230px] flex-col items-center justify-center gap-2.5 rounded-full bg-lime p-6 text-center print:max-w-[150mm]">
      <EasyQMark className="h-10 w-10" strokeWidth={3} />
      <p className="text-[1.375rem] font-semibold leading-tight">Queue from your phone</p>
      <p className="text-xs font-semibold">Scan the poster inside</p>
    </div>
  )
}
