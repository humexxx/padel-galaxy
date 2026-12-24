import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { findPlayerByName, normalizeName, type PlayerRecord } from "@/lib/players"

// The chosen players, in order. By pairs, slots 2k and 2k+1 are pair k and an
// empty slot is a partner still to be chosen: taking someone out leaves a gap
// instead of moving the pairs that come after.

export const EMPTY_SLOT: PlayerSelection = { id: null, name: "" }

export function isFilled(slot: PlayerSelection): boolean {
  return slot.name.trim().length > 0
}

export function firstName({ name }: PlayerSelection): string {
  return name.trim().split(/\s+/)[0]
}

/** The same record or, for names that aren't saved yet, the same name. */
export function isSamePlayer(a: PlayerSelection, b: PlayerSelection): boolean {
  if (a.id || b.id) return a.id === b.id
  return normalizeName(a.name) === normalizeName(b.name)
}

/** By pairs, a gap in an earlier pair is filled first. */
export function nextSlot(slots: PlayerSelection[], byPairs: boolean): number {
  const gap = byPairs ? slots.findIndex((s) => !isFilled(s)) : -1
  return gap === -1 ? slots.length : gap
}

export function setPlayer(
  slots: PlayerSelection[],
  index: number,
  player: PlayerSelection,
): PlayerSelection[] {
  const next = withLength(slots, Math.max(slots.length, index + 1))
  next[index] = player
  return next
}

export function removePlayer(
  slots: PlayerSelection[],
  index: number,
  byPairs: boolean,
): PlayerSelection[] {
  return byPairs
    ? dropTrailingGaps(setPlayer(slots, index, EMPTY_SLOT))
    : slots.filter((_, i) => i !== index)
}

export function removePair(slots: PlayerSelection[], pair: number): PlayerSelection[] {
  return dropTrailingGaps(slots.filter((_, i) => Math.floor(i / 2) !== pair))
}

export type PairSlots = { index: number; players: [PlayerSelection, PlayerSelection] }

export function pairsOf(slots: PlayerSelection[]): PairSlots[] {
  return Array.from({ length: Math.ceil(slots.length / 2) }, (_, index) => ({
    index,
    players: [slots[2 * index], slots[2 * index + 1] ?? EMPTY_SLOT],
  }))
}

/** Normalized names that more than one of the chosen players has. */
export function repeatedNames(slots: PlayerSelection[]): Set<string> {
  const names = slots.filter(isFilled).map((s) => normalizeName(s.name))
  return new Set(names.filter((name, i) => names.indexOf(name) !== i))
}

/**
 * Admin shortcut: a placeholder name in every empty slot up to `length`. When
 * the roster already has a "Test N" it is linked, not created again.
 */
export function fillWithTestPlayers(
  slots: PlayerSelection[],
  length: number,
  roster: PlayerRecord[],
): PlayerSelection[] {
  const used = new Set(slots.filter(isFilled).map((s) => normalizeName(s.name)))
  let counter = 0
  return withLength(slots, Math.max(slots.length, length)).map((slot) => {
    if (isFilled(slot)) return slot
    let name = `Test ${++counter}`
    while (used.has(normalizeName(name))) name = `Test ${++counter}`
    const existing = findPlayerByName(roster, name)
    return existing ? { id: existing.id, name: existing.name } : { id: null, name }
  })
}

function withLength(slots: PlayerSelection[], length: number): PlayerSelection[] {
  return Array.from({ length }, (_, i) => slots[i] ?? EMPTY_SLOT)
}

function dropTrailingGaps(slots: PlayerSelection[]): PlayerSelection[] {
  let end = slots.length
  while (end > 0 && !isFilled(slots[end - 1])) end--
  return slots.slice(0, end)
}
