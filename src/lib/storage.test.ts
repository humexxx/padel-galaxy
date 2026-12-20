import { describe, it, expect, vi, beforeEach } from "vitest"

const setDoc = vi.fn().mockResolvedValue(undefined)
const updateDoc = vi.fn().mockResolvedValue(undefined)
const getDocFromServer = vi.fn()
const runTransaction = vi.fn()

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  deleteField: () => "DELETE",
  doc: vi.fn(() => ({ id: "ref" })),
  getDocFromServer: (...args: unknown[]) => getDocFromServer(...args),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  runTransaction: (...args: unknown[]) => runTransaction(...args),
  waitForPendingWrites: vi.fn().mockResolvedValue(undefined),
  setDoc: (...args: unknown[]) => setDoc(...args),
  updateDoc: (...args: unknown[]) => updateDoc(...args),
  where: vi.fn(),
}))

vi.mock("@/lib/firebase", () => ({ db: {} }))

import { savePozo, savePozoChanges, ScheduleConflictError } from "./storage"
import { advanceRound, recordMatchResult, startPozo } from "./pozo/factory"
import { stampSchedule } from "./pozo/codec"
import { createPozo, DEFAULT_CONFIG } from "./pozo/factory"
import type { Pozo } from "./pozo/types"

const PLAYERS = Array.from({ length: 8 }, (_, i) => ({
  id: `p${i + 1}`,
  name: `P${i + 1}`,
}))

function makePozo(overrides: Partial<Pozo> = {}): Pozo {
  return {
    ...createPozo({
      name: "T",
      ownerId: "o",
      players: PLAYERS,
      config: DEFAULT_CONFIG,
      groupId: "g1",
    }),
    ...overrides,
  }
}

function writtenDoc(): Record<string, unknown> {
  return setDoc.mock.calls.at(-1)?.[1] as Record<string, unknown>
}

beforeEach(() => {
  setDoc.mockClear()
  updateDoc.mockClear()
})

describe("savePozo", () => {
  it("drops undefined fields — Firestore rejects them outright", async () => {
    // What `handleChangeGroup(undefined)` produces when an organizer clears
    // a pozo's group: `{ ...pozo, groupId: undefined }`.
    await savePozo(makePozo({ groupId: undefined }))
    const written = writtenDoc()
    expect("groupId" in written).toBe(false)
    expect(Object.values(written).every((v) => v !== undefined)).toBe(true)
  })

  it("writes the group through when the pozo has one", async () => {
    await savePozo(makePozo())
    expect(writtenDoc().groupId).toBe("g1")
  })

  it("leaves every other field intact", async () => {
    const pozo = makePozo({ groupId: undefined })
    await savePozo(pozo)
    const written = writtenDoc()
    expect(written.id).toBe(pozo.id)
    expect(written.ownerId).toBe("o")
    expect(written.players).toHaveLength(8)
    // Falsy-but-defined values must survive — a naive truthiness filter
    // would eat currentRound: 0 and the null timestamps.
    expect(written.currentRound).toBe(0)
    expect("startedAt" in written).toBe(true)
    expect(written.startedAt).toBeNull()
  })
})

describe("savePozoChanges", () => {
  it("writes a result as a field update, never the whole document", async () => {
    const prev = makePozo()
    const next = { ...prev, name: "Otro nombre" }
    await savePozoChanges(prev, next)
    expect(setDoc).not.toHaveBeenCalled()
    expect(updateDoc).toHaveBeenCalledWith({ id: "ref" }, { name: "Otro nombre" })
  })

  it("clears a group with a field delete", async () => {
    const prev = makePozo()
    await savePozoChanges(prev, { ...prev, groupId: undefined })
    expect(updateDoc.mock.calls[0][1]).toEqual({ groupId: "DELETE" })
  })

  it("doesn't write when nothing changed", async () => {
    const prev = makePozo()
    await savePozoChanges(prev, { ...prev })
    expect(updateDoc).not.toHaveBeenCalled()
  })
})

describe("savePozoChanges when a round is refused", () => {
  function advanced() {
    let prev: Pozo = { ...startPozo(makePozo(), 1_000), scheduleId: "s1" }
    for (const m of prev.matches) prev = recordMatchResult(prev, m.id, 6, 2)
    return { prev, next: stampSchedule(prev, advanceRound(prev, 2_000)) }
  }
  const denied = Object.assign(new Error("denied"), { code: "permission-denied" })

  it("reports a conflict and rescues when another phone's round is stored", async () => {
    const { prev, next } = advanced()
    updateDoc.mockRejectedValueOnce(denied)
    getDocFromServer.mockResolvedValue({ exists: () => true, data: () => ({ ...prev, scheduleId: "theirs" }) })
    runTransaction.mockImplementation(async (_db, fn) =>
      fn({ get: async () => ({ exists: () => true, data: () => ({ ...prev, scheduleId: "theirs" }) }), update: vi.fn() }),
    )
    const err = await savePozoChanges(prev, next).catch((e) => e)
    expect(err).toBeInstanceOf(ScheduleConflictError)
    expect(err.silent).toBe(false)
    expect(err.unchecked).toBe(false)
  })

  it("passes any other refusal through as a plain error", async () => {
    const { prev, next } = advanced()
    updateDoc.mockRejectedValueOnce(denied)
    // The stored schedule is still the one this write built on.
    getDocFromServer.mockResolvedValue({ exists: () => true, data: () => ({ ...prev }) })
    const err = await savePozoChanges(prev, next).catch((e) => e)
    expect(err).toBe(denied)
  })

  it("stays quiet when the stored round is the one this phone planned", async () => {
    const { prev, next } = advanced()
    updateDoc.mockRejectedValueOnce(denied)
    getDocFromServer.mockResolvedValue({ exists: () => true, data: () => ({ ...next }) })
    const err = await savePozoChanges(prev, next).catch((e) => e)
    expect(err).toBeInstanceOf(ScheduleConflictError)
    expect(err.silent).toBe(true)
  })

  it("reports a pozo another phone closed meanwhile", async () => {
    const { prev, next } = advanced()
    updateDoc.mockRejectedValueOnce(denied)
    const closed = { ...prev, status: "finished" }
    getDocFromServer.mockResolvedValue({ exists: () => true, data: () => closed })
    runTransaction.mockImplementation(async (_db, fn) =>
      fn({ get: async () => ({ exists: () => true, data: () => closed }), update: vi.fn() }),
    )
    const err = await savePozoChanges(prev, next).catch((e) => e)
    expect(err).toBeInstanceOf(ScheduleConflictError)
    expect(err.reason).toBe("finished")
  })

  it("stays quiet when the stored pozo already moved past the identical round", async () => {
    const { prev, next } = advanced()
    updateDoc.mockRejectedValueOnce(denied)
    const further = { ...next, scheduleId: "later", matches: [...next.matches, { ...next.matches[0], id: "extra", round: 2 }] }
    getDocFromServer.mockResolvedValue({ exists: () => true, data: () => further })
    const err = await savePozoChanges(prev, next).catch((e) => e)
    expect(err.silent).toBe(true)
  })

  it("stays quiet when another phone started play first", async () => {
    const warm = startPozo(makePozo(), 1_000)
    const playing = { ...warm, status: "playing" as const, roundStartedAt: 2_000 }
    updateDoc.mockRejectedValueOnce(denied)
    getDocFromServer.mockResolvedValue({ exists: () => true, data: () => ({ ...playing, roundStartedAt: 1_900 }) })
    const err = await savePozoChanges(warm, playing).catch((e) => e)
    expect(err).toBeInstanceOf(ScheduleConflictError)
    expect(err.silent).toBe(true)
  })

  it("shows the error when a result write is refused, even if the pozo is where it was", async () => {
    const prev = startPozo(makePozo(), 1_000)
    const next = recordMatchResult(prev, prev.matches[0].id, 6, 1)
    updateDoc.mockRejectedValueOnce(denied)
    getDocFromServer.mockResolvedValue({ exists: () => true, data: () => prev })
    const err = await savePozoChanges(prev, next).catch((e) => e)
    expect(err).toBe(denied)
  })
})
