import { describe, expect, it } from "vitest"
import { ticketView } from "@/components/recruiter/ticket-view"

describe("recruiter mode ticket view", () => {
  it("at the hero: the full ticket, no tab", () => {
    expect(ticketView({ phase: "live", docked: false })).toEqual({ showMachine: true, showTab: false, tabAction: "reprint" })
  })

  it("scrolled past the hero: the pinned tab appears and starts the journey", () => {
    expect(ticketView({ phase: "live", docked: true })).toEqual({ showMachine: true, showTab: true, tabAction: "journey" })
  })

  it("after ×: a tab at the hero that reprints, and the fast lane once scrolled down", () => {
    expect(ticketView({ phase: "min", docked: false })).toEqual({ showMachine: false, showTab: true, tabAction: "reprint" })
    expect(ticketView({ phase: "min", docked: true })).toEqual({ showMachine: false, showTab: true, tabAction: "journey" })
  })

  it("once the ticket is torn or the portal is open, the tab is gone", () => {
    for (const phase of ["torn", "journey"] as const) {
      expect(ticketView({ phase, docked: false }).showTab).toBe(false)
      expect(ticketView({ phase, docked: true }).showTab).toBe(false)
    }
  })
})
