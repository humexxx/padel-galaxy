import { describe, expect, it } from "vitest"

import {
  EMPTY_SLOT,
  fillWithTestPlayers,
  isSamePlayer,
  nextSlot,
  pairsOf,
  removePair,
  removePlayer,
  repeatedNames,
  setPlayer,
} from "@/components/pozo/form/slots"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { normalizeName, type PlayerRecord } from "@/lib/players"

const saved = (name: string): PlayerSelection => ({ id: `id-${name}`, name })
const typed = (name: string): PlayerSelection => ({ id: null, name })
const names = (slots: PlayerSelection[]) => slots.map((s) => s.name || "-").join(" ")

function add(slots: PlayerSelection[], byPairs: boolean, ...players: PlayerSelection[]) {
  return players.reduce((curr, p) => setPlayer(curr, nextSlot(curr, byPairs), p), slots)
}

describe("the slots of a pozo", () => {
  it("fills pairs in the order people are chosen", () => {
    const slots = add([], true, saved("A"), saved("B"), saved("C"))
    expect(pairsOf(slots).map((p) => names(p.players))).toEqual(["A B", "C -"])
  })

  it("keeps every other pair as it is when someone leaves theirs", () => {
    const slots = add([], true, saved("A"), saved("B"), saved("C"), saved("D"))
    const gap = removePlayer(slots, 1, true)
    expect(names(gap)).toBe("A - C D")
    expect(names(add(gap, true, saved("E"), saved("F")))).toBe("A E C D F")
  })

  it("leaves no empty places at the end", () => {
    const slots = add([], true, saved("A"), saved("B"), saved("C"))
    expect(names(removePlayer(slots, 2, true))).toBe("A B")
    expect(names(removePlayer(removePlayer(slots, 1, true), 2, true))).toBe("A")
  })

  it("has no gaps without pairs", () => {
    const slots = add([], false, saved("A"), saved("B"), saved("C"))
    expect(names(removePlayer(slots, 0, false))).toBe("B C")
  })

  it("removes a whole pair and moves the next ones up", () => {
    const slots = add([], true, saved("A"), saved("B"), saved("C"), saved("D"))
    expect(names(removePair(slots, 0))).toBe("C D")
  })

  it("can fill a place further on, leaving the ones before empty", () => {
    expect(names(setPlayer([], 3, saved("D")))).toBe("- - - D")
  })

  it("tells people apart by record, and by name until they have one", () => {
    expect(isSamePlayer(saved("Ana"), { id: "id-Ana", name: "Anita" })).toBe(true)
    expect(isSamePlayer(saved("Ana"), typed("Ana"))).toBe(false)
    expect(isSamePlayer(typed("José"), typed(" jose "))).toBe(true)
  })

  it("finds repeated names whatever their case and accents", () => {
    const slots = [saved("José"), typed("jose"), saved("Ana"), EMPTY_SLOT, EMPTY_SLOT]
    expect([...repeatedNames(slots)]).toEqual([normalizeName("José")])
  })
})

describe("fillWithTestPlayers", () => {
  const roster = [
    { id: "id-test-2", name: "Test 2", nameLower: "test 2", ownerId: "owner-1" },
  ] as PlayerRecord[]

  it("fills only the empty places, reusing the test players already saved", () => {
    const slots = [saved("Ana"), EMPTY_SLOT, typed("Test 1")]
    expect(fillWithTestPlayers(slots, 5, roster)).toEqual([
      saved("Ana"),
      { id: "id-test-2", name: "Test 2" },
      typed("Test 1"),
      typed("Test 3"),
      typed("Test 4"),
    ])
  })
})
