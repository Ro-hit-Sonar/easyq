"use client"

import { useEffect, useState } from "react"
import type { Ticket } from "@easyq/contracts"
import { Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export interface TransferTarget {
  key: string
  label: string
  detail: string
  body: { counterId: string } | { queueId: string }
}

/** "Transfer A-29": send the called customer to another counter or another service. */
export function TransferDialog({
  ticket,
  targets,
  open,
  busy,
  onOpenChange,
  onTransfer,
}: {
  ticket: Ticket
  targets: TransferTarget[]
  open: boolean
  busy: boolean
  onOpenChange: (open: boolean) => void
  onTransfer: (target: TransferTarget) => void
}) {
  const [selected, setSelected] = useState<string | null>(null)
  // Preselect the first target each time the dialog opens; polls must not reset the choice.
  useEffect(() => {
    if (open) setSelected(targets[0]?.key ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const choice = targets.find((t) => t.key === selected) ?? null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[460px] gap-5 rounded-panel p-7">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[1.625rem] font-medium">Transfer {ticket.displayNumber}</DialogTitle>
          <DialogDescription className="text-base text-slate">{ticket.name} keeps their place in the new queue.</DialogDescription>
        </DialogHeader>

        {targets.length === 0 ? (
          <p className="rounded-2xl bg-surface px-4 py-5 text-[0.9375rem] text-slate">
            There is no other open counter or service to send them to.
          </p>
        ) : (
          <div role="radiogroup" aria-label="Transfer to" className="flex flex-col gap-2">
            <span className="text-label">Transfer to</span>
            {targets.map((t) => {
              const on = t.key === selected
              return (
                <button
                  key={t.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setSelected(t.key)}
                  className={cn(
                    "flex h-[60px] items-center gap-3 rounded-2xl border-2 px-4 text-left",
                    on ? "border-ink" : "border-[#ECECEC]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                      on ? "border-ink bg-lime" : "border-[#C9CBD0]",
                    )}
                    aria-hidden="true"
                  >
                    {on && <span className="h-2 w-2 rounded-full bg-ink" />}
                  </span>
                  <span className="flex-1 text-base font-semibold">{t.label}</span>
                  <span className="text-[0.875rem] text-slate">{t.detail}</span>
                </button>
              )
            })}
          </div>
        )}

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-[54px] flex-1 rounded-full bg-surface text-base font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!choice || busy}
            onClick={() => choice && onTransfer(choice)}
            className="flex h-[54px] flex-1 items-center justify-center gap-2 rounded-full bg-lime text-base font-semibold disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Transfer
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
