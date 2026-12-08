import { describe, expect, it } from "vitest"
import type { TicketRecord } from "../src/ports"
import { addDays, counterStatus, customersPerHour, peakWait, queueLoad, rangeDays, ratingSummary, summarize } from "../src/rules/insights"

const IST = "Asia/Kolkata"
const at = (iso: string) => new Date(iso)
function ticket(over: Partial<TicketRecord>): TicketRecord {
  return {
    id: "t", token: "t", businessId: "b", queueId: "q", serviceDay: "2026-12-08", number: 1, name: "x", status: "waiting",
    counterId: null, joinedAt: at("2026-12-08T04:30:00Z"), calledAt: null, checkedInAt: null, servedAt: null, endedAt: null,
    replacedById: null, movedBackAt: null, ...over,
  }
}

describe("rangeDays", () => {
  it("today compares with the same weekday last week; longer ranges with the period before", () => {
    const now = at("2026-12-08T20:00:00Z") // 9 Dec 01:30 in India
    expect(rangeDays("today", now, IST)).toEqual({ fromDay: "2026-12-09", toDay: "2026-12-09", previousFromDay: "2026-12-02", previousToDay: "2026-12-02" })
    expect(rangeDays("7d", now, IST)).toEqual({ fromDay: "2026-12-03", toDay: "2026-12-09", previousFromDay: "2026-11-26", previousToDay: "2026-12-02" })
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28")
  })
})

describe("summarize", () => {
  it("counts served and no-shows, and averages join-to-call", () => {
    const totals = summarize([
      ticket({ status: "served", calledAt: at("2026-12-08T04:34:00Z") }),
      ticket({ status: "no_show", calledAt: at("2026-12-08T04:38:00Z") }),
      ticket({ status: "missed", calledAt: at("2026-12-08T04:36:00Z") }),
      ticket({ status: "waiting" }),
    ])
    expect(totals).toEqual({ served: 1, avgWaitMinutes: 6, noShows: 2, noShowRate: 67 })
    expect(summarize([])).toEqual({ served: 0, avgWaitMinutes: null, noShows: 0, noShowRate: 0 })
  })
})

describe("per hour and peak wait", () => {
  it("buckets by local join hour and finds the slowest hour", () => {
    const tickets = [
      ticket({ joinedAt: at("2026-12-08T04:30:00Z"), calledAt: at("2026-12-08T04:34:00Z") }), // 10:00 IST, 4 min
      ticket({ joinedAt: at("2026-12-08T05:35:00Z"), calledAt: at("2026-12-08T05:47:00Z") }), // 11:05 IST, 12 min
      ticket({ joinedAt: at("2026-12-08T05:40:00Z") }), // 11:10 IST, still waiting
    ]
    const hours = customersPerHour(tickets, IST)
    expect(hours).toHaveLength(24)
    expect(hours[10]).toEqual({ hour: 10, count: 1 })
    expect(hours[11]).toEqual({ hour: 11, count: 2 })
    expect(peakWait(tickets, IST)).toEqual({ hour: 11, minutes: 12 })
    expect(peakWait([ticket({})], IST)).toBeNull()
  })
})

describe("ratingSummary", () => {
  it("averages to one decimal and counts tags, most picked first", () => {
    expect(
      ratingSummary([
        { rating: 5, tags: ["Short wait", "Friendly staff"] },
        { rating: 4, tags: ["Short wait"] },
        { rating: 4, tags: [] },
      ]),
    ).toEqual({ average: 4.3, count: 3, tags: [{ tag: "Short wait", count: 2 }, { tag: "Friendly staff", count: 1 }] })
    expect(ratingSummary([]).average).toBeNull()
  })
})

describe("live states", () => {
  it("queue load and counter status", () => {
    expect(queueLoad(false, 9, 2)).toBe("closed")
    expect(queueLoad(true, 0, 2)).toBe("quiet")
    expect(queueLoad(true, 6, 2)).toBe("open")
    expect(queueLoad(true, 7, 2)).toBe("busy")
    expect(queueLoad(true, 4, 0)).toBe("busy")
    expect(counterStatus({ isActive: false, isPaused: false }, false)).toBe("offline")
    expect(counterStatus({ isActive: true, isPaused: true }, true)).toBe("serving")
    expect(counterStatus({ isActive: true, isPaused: true }, false)).toBe("paused")
    expect(counterStatus({ isActive: true, isPaused: false }, false)).toBe("free")
  })
})
