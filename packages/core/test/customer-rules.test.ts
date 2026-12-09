import { describe, expect, it } from "vitest"
import {
  averageServiceMinutes,
  canRejoin,
  DEFAULT_SERVICE_MINUTES,
  estimateWaitMinutes,
  holdExpiresAt,
  nextOpening,
  ticketStage,
} from "../src/rules/customer"
import type { TicketRecord } from "../src/ports"
import { zonedTimeToUtc } from "../src/time"

const at = (iso: string) => new Date(iso)

function served(calledAt: string, minutes: number): TicketRecord {
  const called = at(calledAt)
  return {
    id: calledAt, token: calledAt, businessId: "b", queueId: "q", serviceDay: "2026-12-08", number: 1, name: "x",
    status: "served", counterId: null, joinedAt: called, calledAt: called, checkedInAt: null,
    servedAt: new Date(called.getTime() + minutes * 60_000), endedAt: null, replacedById: null, movedBackAt: null,
  }
}

describe("ticketStage", () => {
  const none = { checkedInAt: null }
  it("waiting becomes almost at the business's almost position", () => {
    expect(ticketStage({ status: "waiting", ...none }, 4, 2)).toBe("waiting")
    expect(ticketStage({ status: "waiting", ...none }, 3, 2)).toBe("waiting")
    expect(ticketStage({ status: "waiting", ...none }, 2, 2)).toBe("almost")
    expect(ticketStage({ status: "waiting", ...none }, 1, 2)).toBe("almost")
    expect(ticketStage({ status: "waiting", ...none }, 3, 3)).toBe("almost")
  })
  it("called is your turn until checked in", () => {
    expect(ticketStage({ status: "called", ...none }, null, 2)).toBe("your_turn")
    expect(ticketStage({ status: "called", checkedInAt: new Date() }, null, 2)).toBe("checked_in")
    expect(ticketStage({ status: "serving", ...none }, null, 2)).toBe("checked_in")
  })
  it("finished statuses", () => {
    expect(ticketStage({ status: "missed", ...none }, null, 2)).toBe("missed")
    expect(ticketStage({ status: "no_show", ...none }, null, 2)).toBe("missed")
    expect(ticketStage({ status: "served", ...none }, null, 2)).toBe("served")
    expect(ticketStage({ status: "left", ...none }, null, 2)).toBe("left")
  })
})

describe("canRejoin", () => {
  it("only missed or no-show tickets, once", () => {
    expect(canRejoin({ status: "missed", replacedById: null })).toBe(true)
    expect(canRejoin({ status: "no_show", replacedById: null })).toBe(true)
    expect(canRejoin({ status: "missed", replacedById: "t2" })).toBe(false)
    expect(canRejoin({ status: "left", replacedById: null })).toBe(false)
    expect(canRejoin({ status: "waiting", replacedById: null })).toBe(false)
  })
})

describe("waits", () => {
  it("hold expiry is calledAt plus the hold time", () => {
    expect(holdExpiresAt(null, 120)).toBeNull()
    expect(holdExpiresAt(at("2026-12-08T05:00:00Z"), 180)?.toISOString()).toBe("2026-12-08T05:03:00.000Z")
  })

  it("average service time falls back to the default", () => {
    expect(averageServiceMinutes([])).toBe(DEFAULT_SERVICE_MINUTES)
  })

  it("average service time uses today's served tickets, at least a minute", () => {
    expect(averageServiceMinutes([served("2026-12-08T05:00:00Z", 2), served("2026-12-08T05:10:00Z", 4)])).toBe(3)
    expect(averageServiceMinutes([served("2026-12-08T05:00:00Z", 0.2)])).toBe(1)
  })

  it("estimated wait rounds up", () => {
    expect(estimateWaitMinutes(0, 5)).toBe(0)
    expect(estimateWaitMinutes(3, 2)).toBe(6)
    expect(estimateWaitMinutes(2, 2.4)).toBe(5)
  })
})

describe("nextOpening (Asia/Kolkata, +05:30)", () => {
  const tz = "Asia/Kolkata"
  // 2026-12-08 is a Tuesday (day 2).
  const weekdays = [1, 2, 3, 4, 5].map((day) => ({ day, open: "09:00", close: "17:00" }))

  it("is null without opening hours", () => {
    expect(nextOpening([], at("2026-12-08T10:00:00Z"), tz)).toBeNull()
  })

  it("later today when before opening", () => {
    // 07:00 IST Tuesday → 09:00 IST Tuesday
    expect(nextOpening(weekdays, at("2026-12-08T01:30:00Z"), tz)?.toISOString()).toBe("2026-12-08T03:30:00.000Z")
  })

  it("tomorrow when past today's opening", () => {
    // 18:00 IST Tuesday → 09:00 IST Wednesday
    expect(nextOpening(weekdays, at("2026-12-08T12:30:00Z"), tz)?.toISOString()).toBe("2026-12-09T03:30:00.000Z")
  })

  it("skips the weekend", () => {
    // 18:00 IST Friday 2026-12-11 → 09:00 IST Monday 2026-12-14
    expect(nextOpening(weekdays, at("2026-12-11T12:30:00Z"), tz)?.toISOString()).toBe("2026-12-14T03:30:00.000Z")
  })

  it("local time converts across daylight saving", () => {
    // London is on BST (+01:00) in July and GMT in December.
    expect(zonedTimeToUtc({ year: 2026, month: 7, day: 1, hour: 9, minute: 0 }, "Europe/London").toISOString()).toBe("2026-07-01T08:00:00.000Z")
    expect(zonedTimeToUtc({ year: 2026, month: 12, day: 1, hour: 9, minute: 0 }, "Europe/London").toISOString()).toBe("2026-12-01T09:00:00.000Z")
  })
})

describe("turnAlert", () => {
  it("alerts on reaching the almost position and on being called, never on first load", async () => {
    const { turnAlert } = await import("../src/rules/customer")
    expect(turnAlert(null, "your_turn")).toBeNull()
    expect(turnAlert("waiting", "almost")).toBe("almost")
    expect(turnAlert("almost", "almost")).toBeNull()
    expect(turnAlert("waiting", "your_turn")).toBe("turn")
    expect(turnAlert("almost", "your_turn")).toBe("turn")
    expect(turnAlert("your_turn", "checked_in")).toBeNull()
    expect(turnAlert("missed", "almost")).toBeNull()
  })

  it("words positions and hold times", async () => {
    const { ordinal, holdTimeWords } = await import("../src/rules/customer")
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 112].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "112th"])
    expect(holdTimeWords(120)).toBe("2 minutes")
    expect(holdTimeWords(60)).toBe("1 minute")
    expect(holdTimeWords(45)).toBe("45 seconds")
    expect(holdTimeWords(90)).toBe("90 seconds")
  })
})
