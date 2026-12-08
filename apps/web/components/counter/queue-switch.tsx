"use client"

import { cn } from "@/lib/utils"

/** The open/closed toggle from the AdminQueues frame: ink track and lime knob when open. */
export function QueueSwitch({
  open,
  onChange,
  disabled,
  label,
}: {
  open: boolean
  onChange: (open: boolean) => void
  disabled?: boolean
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={open}
      aria-label={`${label}: ${open ? "open" : "closed"}`}
      disabled={disabled}
      onClick={() => onChange(!open)}
      className="inline-flex items-center gap-2.5 text-[0.9375rem] font-medium disabled:opacity-60"
    >
      <span className={cn("relative h-6 w-10 rounded-full transition-colors", open ? "bg-ink" : "bg-mist")}>
        <span
          className={cn(
            "absolute top-[3px] h-[18px] w-[18px] rounded-full transition-all",
            open ? "left-[19px] bg-lime" : "left-[3px] bg-white",
          )}
        />
      </span>
      {open ? "Open" : "Closed"}
    </button>
  )
}
