import { describe, expect, it } from "vitest"
import { minutesLeft, railState, STOPS } from "@/components/recruiter/journey"

const statuses = (active: number, frac = 0, done = false) =>
  railState({ active, frac, done }).segments.map((s) => s.status)

describe("recruiter mode journey rail", () => {
  it("before the first stop: 01 is up next and the whole read is ahead", () => {
    const r = railState({ active: -1, frac: 0, done: false })
    expect(statuses(-1)).toEqual(["next", "waiting", "waiting", "waiting", "waiting", "waiting", "waiting"])
    expect(r.nowNum).toBe("R-01")
    expect(r.nowTag).toBe("Up next")
    expect(r.nowLabel).toBe("01 · Problem & user flow")
    expect(r.servedText).toBe("0 of 7 served")
    expect(r.waitText).toBe("About 14 min in total")
  })

  it("mid-stop: earlier stops served, the active one fills, the next is up", () => {
    const r = railState({ active: 3, frac: 0.5, done: false })
    expect(statuses(3, 0.5)).toEqual(["served", "served", "served", "serving", "next", "waiting", "waiting"])
    expect(r.segments.map((s) => s.fill)).toEqual([100, 100, 100, 50, 0, 0, 0])
    expect(r.nowNum).toBe("04")
    expect(r.nowTag).toBe("Now serving")
    expect(r.nowLabel).toBe("Backend & database")
    expect(r.servedText).toBe("3 of 7 served")
    // 3 min × 0.5 left on stop 04, plus 2 + 2 + 2 after it.
    expect(r.waitText).toBe("Next: Testing · ~8 min")
    expect(r.segments[3].aria).toBe("Stop 04, Backend & database: Now serving")
  })

  it("on the last stop there's no next one", () => {
    const r = railState({ active: 6, frac: 0.9, done: false })
    expect(r.waitText).toBe("Last stop · ~1 min")
    expect(r.servedText).toBe("6 of 7 served")
  })

  it("done: every stop served and nothing left", () => {
    const r = railState({ active: 6, frac: 1, done: true })
    expect(statuses(6, 1, true)).toEqual(Array(7).fill("served"))
    expect(r.nowNum).toBe("R-01")
    expect(r.nowTag).toBe("All stops")
    expect(r.nowLabel).toBe("Served. Thanks for visiting")
    expect(r.servedText).toBe("7 of 7 served")
    expect(r.waitText).toBe("No wait left")
  })

  it("never says less than a minute is left", () => {
    expect(minutesLeft({ active: STOPS.length - 1, frac: 1 })).toBe(1)
  })
})
