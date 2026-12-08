"use client"

import { useEffect, useRef } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Kbd } from "./panels"

export const SHORTCUTS = [
  { key: "Space", label: "Call next, or Done and call next" },
  { key: "A", label: "Call again" },
  { key: "N", label: "No-show" },
  { key: "T", label: "Transfer" },
  { key: "P", label: "Pause or resume the counter" },
  { key: "/", label: "Find a ticket or name" },
  { key: "?", label: "Show these shortcuts" },
] as const

export type ShortcutAction = "primary" | "again" | "noshow" | "transfer" | "pause" | "search" | "help"

const KEYS: Record<string, ShortcutAction> = {
  " ": "primary",
  a: "again",
  n: "noshow",
  t: "transfer",
  p: "pause",
  "/": "search",
  "?": "help",
}

/**
 * Counter keyboard shortcuts. Ignored while typing, while a dialog is open,
 * with a modifier key held, or on a held-down repeat.
 */
export function useCounterShortcuts(enabled: boolean, onAction: (action: ShortcutAction) => void) {
  const handler = useRef(onAction)
  handler.current = onAction

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return
      if (target?.closest("button") && e.key === " ") {
        // Space on a focused button would also click it; the shortcut wins.
        e.preventDefault()
      }
      const action = KEYS[e.key.toLowerCase()] ?? KEYS[e.key]
      if (!action) return
      e.preventDefault()
      handler.current(action)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [enabled])
}

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[420px] rounded-panel p-7">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[1.375rem] font-semibold">Keyboard shortcuts</DialogTitle>
          <DialogDescription className="text-slate">Run the counter without the mouse.</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col gap-2.5">
          {SHORTCUTS.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-4">
              <dt className="text-[0.9375rem]">{s.label}</dt>
              <dd>
                <Kbd>{s.key}</Kbd>
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
