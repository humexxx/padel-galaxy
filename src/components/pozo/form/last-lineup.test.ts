import { describe, expect, it } from "vitest"

import { lastLineup, lineupNames } from "@/components/pozo/form/last-lineup"
import { normalizeName, type PlayerRecord } from "@/lib/players"
import type { Pozo } from "@/lib/pozo/types"

const NAMES = ["Ana Paz", "Bruno Gil", "Carla Sol", "Diego Rey"]
const players = NAMES.map((name, i) => ({
  id: `p${i}`,
  name,
  nameLower: normalizeName(name),
  ownerId: "me",
})) as PlayerRecord[]

function pozo(overrides: Partial<Pozo>, courts = 2): Pozo {
  return {
    id: "x",
    ownerId: "me",
    players: [0, 1, 2, 3].map((i) => ({ id: `p${i}`, name: "Nombre viejo" })),
    config: { courts },
    ...overrides,
  } as Pozo
}

const byPairs = (teams: Pozo["teams"]) =>
  pozo({ teams, config: { courts: 3, format: "parejas" } as Pozo["config"] })

describe("lastLineup", () => {
  it("takes the latest pozo this organizer ran, with today's names", () => {
    const pozos = [pozo({ ownerId: "someone-else" }), pozo({}, 3), pozo({}, 5)]
    const last = lastLineup({ pozos, players, ownerId: "me", byPairs: false })
    expect(last?.slots.map((s) => s.name)).toEqual(NAMES)
    expect(last?.courts).toBe(3)
  })

  it("keeps the pairs, and only their own gap when someone isn't there any more", () => {
    const teams = [
      { playerA: "p2", playerB: "gone" },
      { playerA: "gone-too", playerB: "and-gone" },
      { playerA: "p1", playerB: "p0" },
    ]
    const last = lastLineup({
      pozos: [pozo({}), byPairs(teams)],
      players,
      ownerId: "me",
      byPairs: true,
    })
    expect(last?.slots.map((s) => s.id)).toEqual(["p2", null, "p1", "p0"])
    expect(lineupNames(last!, true)).toBe("Carla · Bruno y Ana")
  })

  it("has nothing to offer without a pozo of that kind or enough people left from it", () => {
    const input = { players, ownerId: "me" }
    expect(lastLineup({ ...input, pozos: [], byPairs: false })).toBeNull()
    expect(lastLineup({ ...input, pozos: [pozo({})], byPairs: true })).toBeNull()
    for (const left of [[], players.slice(0, 1)]) {
      expect(
        lastLineup({ pozos: [pozo({})], players: left, ownerId: "me", byPairs: false }),
      ).toBeNull()
    }
    const onePair = byPairs([{ playerA: "p0", playerB: "p1" }])
    expect(lastLineup({ ...input, pozos: [onePair], byPairs: true })).toBeNull()
  })
})
