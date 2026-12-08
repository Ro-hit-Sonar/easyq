import { describe, expect, it } from "vitest"
import { averageWaitMinutes, canMoveBack, moveBackJoinedAt, nextToCall } from "../src/rules/staff"

const at = (minute: number) => new Date(Date.UTC(2026, 11, 8, 4, minute))
const line = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `t${i + 1}`, joinedAt: at(i) }))
/** Re-sorts the line the way listWaiting does after a move. */
const reorder = (waiting: ReturnType<typeof line>, id: string, joinedAt: Date) =>
  waiting.map((t) => (t.id === id ? { ...t, joinedAt } : t)).sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())

describe("nextToCall", () => {
  it("is the head of the line, or null when nobody waits", () => {
    expect(nextToCall(line(3))?.id).toBe("t1")
    expect(nextToCall([])).toBeNull()
  })
})

describe("moveBackJoinedAt", () => {
  it("moves a ticket the given number of places back", () => {
    const waiting = line(6)
    const joinedAt = moveBackJoinedAt(waiting, "t2", 3)!
    expect(reorder(waiting, "t2", joinedAt).map((t) => t.id)).toEqual(["t1", "t3", "t4", "t5", "t2", "t6"])
  })

  it("moves to the end when fewer people are behind", () => {
    const waiting = line(4)
    const joinedAt = moveBackJoinedAt(waiting, "t3", 3)!
    expect(reorder(waiting, "t3", joinedAt).map((t) => t.id)).toEqual(["t1", "t2", "t4", "t3"])
  })

  it("is null for the last ticket or one not in the line", () => {
    expect(moveBackJoinedAt(line(3), "t3", 3)).toBeNull()
    expect(moveBackJoinedAt(line(3), "nope", 3)).toBeNull()
  })
})

describe("canMoveBack", () => {
  it("only once, only while waiting, only with someone behind", () => {
    expect(canMoveBack({ status: "waiting", movedBackAt: null }, 1, 3)).toBe(true)
    expect(canMoveBack({ status: "waiting", movedBackAt: at(0) }, 1, 3)).toBe(false)
    expect(canMoveBack({ status: "waiting", movedBackAt: null }, 3, 3)).toBe(false)
    expect(canMoveBack({ status: "called", movedBackAt: null }, null, 3)).toBe(false)
  })
})

describe("averageWaitMinutes", () => {
  it("averages join-to-call over called tickets, null before the first call", () => {
    expect(averageWaitMinutes([{ joinedAt: at(0), calledAt: null }])).toBeNull()
    expect(
      averageWaitMinutes([
        { joinedAt: at(0), calledAt: at(4) },
        { joinedAt: at(0), calledAt: at(8) },
        { joinedAt: at(0), calledAt: null },
      ]),
    ).toBe(6)
  })
})
