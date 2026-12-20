import { describe, expect, it } from "vitest"

import { applyUpdate, decodePozo, pozoUpdate, stampSchedule, type StoredPozo } from "./codec"
import { advanceRound, createPozo, recordMatchResult, startPozo } from "./factory"
import type { Pozo } from "./types"

const DELETE = Symbol("delete")

function startedPozo(): Pozo {
  return { ...rawStartedPozo(), scheduleId: "s1", schedulePrev: null }
}

function rawStartedPozo(): Pozo {
  const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }))
  return startPozo(
    createPozo({
      name: "Martes",
      ownerId: "o",
      groupId: "g1",
      players,
      config: { courts: 2, matchesPerPlayer: 3, totalDurationMin: 90, warmupMin: 5, algorithm: "random", allowRepeatPairs: false },
    }),
    1_000,
  )
}

describe("decodePozo", () => {
  it("folds the scores map into the matches and drops it", () => {
    const pozo = startedPozo()
    const [m1, m2] = pozo.matches
    const stored: StoredPozo = { ...pozo, scores: { [m2.id]: { gamesA: 6, gamesB: 4 } } }
    const decoded = decodePozo(stored)
    expect("scores" in decoded).toBe(false)
    expect(decoded.matches.find((m) => m.id === m2.id)).toMatchObject({ gamesA: 6, gamesB: 4 })
    expect(decoded.matches.find((m) => m.id === m1.id)).toMatchObject({ gamesA: null, gamesB: null })
  })

  it("prefers the map over a stale result left in the matches array", () => {
    const pozo = recordMatchResult(startedPozo(), startedPozo().matches[0].id, 1, 1)
    const id = pozo.matches[0].id
    const stored: StoredPozo = { ...recordMatchResult(pozo, id, 0, 0), scores: { [id]: { gamesA: 6, gamesB: 2 } } }
    expect(decodePozo(stored).matches[0]).toMatchObject({ gamesA: 6, gamesB: 2 })
  })

  it("leaves pozos without the map as they are", () => {
    const pozo = startedPozo()
    expect(decodePozo(pozo)).toEqual(pozo)
  })
})

describe("pozoUpdate", () => {
  it("writes a result as its own field and nothing else", () => {
    const prev = startedPozo()
    const id = prev.matches[1].id
    const next = recordMatchResult(prev, id, 6, 3)
    expect(pozoUpdate(prev, next, DELETE)).toEqual({ [`scores.${id}`]: { gamesA: 6, gamesB: 3 } })
  })

  it("two phones scoring different courts both keep their result", () => {
    // Both start from the same snapshot; Firestore applies each update's
    // field paths on top of whatever is stored.
    const base = startedPozo()
    const [a, b] = base.matches
    const fromPhoneA = pozoUpdate(base, recordMatchResult(base, a.id, 6, 1), DELETE)!
    const fromPhoneB = pozoUpdate(base, recordMatchResult(base, b.id, 2, 6), DELETE)!
    const stored: StoredPozo = { ...base, scores: {} }
    for (const update of [fromPhoneA, fromPhoneB]) {
      for (const [path, value] of Object.entries(update)) {
        const [, matchId] = path.split(".")
        stored.scores![matchId] = value as { gamesA: number; gamesB: number }
      }
    }
    const decoded = decodePozo(stored)
    expect(decoded.matches.find((m) => m.id === a.id)).toMatchObject({ gamesA: 6, gamesB: 1 })
    expect(decoded.matches.find((m) => m.id === b.id)).toMatchObject({ gamesA: 2, gamesB: 6 })
  })

  it("rewrites the schedule only when a round is added", () => {
    let prev = startedPozo()
    for (const m of prev.matches) prev = recordMatchResult(prev, m.id, 6, 2)
    const next = stampSchedule(prev, advanceRound(prev, 2_000), () => "s2")
    expect(next).toMatchObject({ scheduleId: "s2", schedulePrev: "s1" })
    const update = pozoUpdate(prev, next, DELETE)!
    expect(update.matches).toBe(next.matches)
    expect(update.scheduleId).toBe("s2")
    expect(update.schedulePrev).toBe("s1")
    expect(update.currentRound).toBe(1)
    expect(update.roundStartedAt).toBe(2_000)
    expect(Object.keys(update).some((k) => k.startsWith("scores."))).toBe(false)
  })

  it("removes a cleared field instead of writing undefined", () => {
    const prev = startedPozo()
    const next = { ...prev, groupId: undefined }
    expect(pozoUpdate(prev, next, DELETE)).toEqual({ groupId: DELETE })
  })

  it("returns null when nothing changed", () => {
    const prev = startedPozo()
    expect(pozoUpdate(prev, { ...prev }, DELETE)).toBeNull()
  })

  it("fills a whole round at once as one update", () => {
    const prev = startedPozo()
    let next = prev
    for (const m of prev.matches) next = recordMatchResult(next, m.id, 4, 2)
    const update = pozoUpdate(prev, next, DELETE)!
    expect(Object.keys(update)).toHaveLength(prev.matches.length)
  })
})

describe("stampSchedule", () => {
  it("leaves the version alone when only results changed", () => {
    const prev = startedPozo()
    const next = recordMatchResult(prev, prev.matches[0].id, 6, 0)
    expect(stampSchedule(prev, next)).toBe(next)
  })
})

describe("applyUpdate", () => {
  it("lands a write the same way the document will", () => {
    const prev = startedPozo()
    let next = recordMatchResult(prev, prev.matches[0].id, 6, 1)
    next = { ...next, name: "Renombrado", groupId: undefined }
    const update = pozoUpdate(prev, next, DELETE)!
    expect(applyUpdate(prev, update, DELETE)).toEqual(next)
  })

  it("is idempotent, so laying a pending write over a snapshot that has it changes nothing", () => {
    const prev = startedPozo()
    const next = recordMatchResult(prev, prev.matches[1].id, 3, 6)
    const update = pozoUpdate(prev, next, DELETE)!
    expect(applyUpdate(applyUpdate(prev, update, DELETE), update, DELETE)).toEqual(next)
  })
})

describe("applyUpdate over a newer snapshot", () => {
  it("a pending round change doesn't bring back this phone's stale copy of a result", () => {
    let prev = startedPozo()
    for (const m of prev.matches) prev = recordMatchResult(prev, m.id, 6, 2)
    const next = stampSchedule(prev, advanceRound(prev, 2_000), () => "s2")
    const pending = pozoUpdate(prev, next, DELETE)!
    // Meanwhile another phone corrected the first result.
    const snapshot = recordMatchResult(prev, prev.matches[0].id, 6, 4)
    const shown = applyUpdate(snapshot, pending, DELETE)
    expect(shown.matches.find((m) => m.id === prev.matches[0].id)).toMatchObject({ gamesA: 6, gamesB: 4 })
    expect(shown.currentRound).toBe(1)
  })
})
