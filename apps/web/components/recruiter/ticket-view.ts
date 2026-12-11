/**
 * What the R-01 ticket shows, from its phase and whether the hero ticket has
 * scrolled out of view ("docked"). Kept pure so it can be tested on its own.
 */

export type TicketPhase = "live" | "torn" | "journey" | "min"

export type TicketView = {
  /** The machine and paper ticket in the hero (they scroll away with it). */
  showMachine: boolean
  /** The lime edge tab, pinned to the right of the viewport. */
  showTab: boolean
  /** Docked, the tab is the fast lane; at the hero (after ×) it reprints the ticket. */
  tabAction: "journey" | "reprint"
}

export function ticketView({ phase, docked }: { phase: TicketPhase; docked: boolean }): TicketView {
  return {
    showMachine: phase !== "min",
    showTab: phase === "min" || (docked && phase === "live"),
    tabAction: docked ? "journey" : "reprint",
  }
}
