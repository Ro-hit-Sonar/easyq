"use client"

import { forwardRef, useState } from "react"
import type { Ticket } from "@easyq/contracts"
import { Search } from "lucide-react"
import { minutesSince } from "@/lib/staff-format"
import { cn } from "@/lib/utils"

/** The Up next aside: waiting tickets in queue order, searchable by number or name. */
export const UpNext = forwardRef<HTMLInputElement, { waiting: Ticket[]; now: number }>(function UpNext({ waiting, now }, searchRef) {
  const [query, setQuery] = useState("")
  const q = query.trim().toLowerCase()
  const shown = q
    ? waiting.filter((t) => t.name.toLowerCase().includes(q) || t.displayNumber.toLowerCase().replace("-", "").includes(q.replace("-", "")))
    : waiting

  return (
    <aside className="flex flex-col gap-4 rounded-bento bg-white p-[22px]" aria-label="Up next">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">Up next</h2>
        <span className="text-[0.9375rem] text-slate">{waiting.length} waiting</span>
      </div>

      <label className="flex h-11 items-center gap-2.5 rounded-field bg-[#F4F4F4] px-3.5 text-slate">
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">Find a ticket or name</span>
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && (setQuery(""), e.currentTarget.blur())}
          placeholder="Find a ticket or name"
          className="h-full flex-1 bg-transparent text-[0.9375rem] text-ink outline-none placeholder:text-slate"
        />
      </label>

      {shown.length === 0 ? (
        <p className="py-8 text-center text-[0.9375rem] text-slate">{q ? "No ticket matches that." : "Nobody is waiting."}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {shown.map((t) => (
            <li
              key={t.id}
              className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5", t.id === waiting[0]?.id && "bg-[#F4F9E1]")}
            >
              <span className="w-14 shrink-0 text-lg font-semibold">{t.displayNumber}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-medium">{t.name}</span>
                <span className="block text-[0.8125rem] text-slate">Joined online</span>
              </span>
              <span className="shrink-0 text-[0.875rem] text-slate">{minutesSince(t.joinedAt, now)} min</span>
            </li>
          ))}
        </ol>
      )}
    </aside>
  )
})
