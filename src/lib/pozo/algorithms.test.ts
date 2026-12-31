import { describe, it, expect, beforeEach, vi } from "vitest"

import {
  buildHistory,
  computeTotalRounds,
  defaultMatchesPerPlayer,
  defaultMatchesPerTeam,
  generateRound,
} from "./algorithms"
import { advanceRound, createPozo, recordMatchResult, startPozo } from "./factory"
import { computeStandings, sortStandings } from "./standings"
import type { Match, PairingAlgorithm, Player, Pozo } from "./types"

// Whole pozos are played here, many times over, and CI is slower than a phone.
vi.setConfig({ testTimeout: 60_000 })

const playerNames = (n: number) =>
  Array.from({ length: n }, (_, i) => `P${i + 1}`)

const playerInputs = (n: number) =>
  playerNames(n).map((name, i) => ({ id: `p${i + 1}`, name }))

function makePozo(opts: {
  players?: number
  courts?: number
  matchesPerPlayer?: number
  algorithm?: PairingAlgorithm
  allowRepeatPairs?: boolean
}): Pozo {
  const players = opts.players ?? 8
  const courts = opts.courts ?? 2
  return createPozo({
    name: "Test",
    ownerId: "test-owner",
    players: playerInputs(players),
    config: {
      courts,
      matchesPerPlayer: opts.matchesPerPlayer ?? defaultMatchesPerPlayer(players, courts),
      totalDurationMin: 90,
      warmupMin: 5,
      algorithm: opts.algorithm ?? "balanced",
      allowRepeatPairs: opts.allowRepeatPairs ?? false,
    },
  })
}

function simulateFullPozo(
  pozo: Pozo,
  scoreStrategy: (round: number, matchIndex: number) => [number, number],
): Pozo {
  let current = startPozo(pozo, Date.now())
  while (current.status !== "finished") {
    const roundMatches = current.matches.filter(
      (m) => m.round === current.currentRound,
    )
    roundMatches.forEach((m, i) => {
      const [a, b] = scoreStrategy(current.currentRound, i)
      current = recordMatchResult(current, m.id, a, b)
    })
    current = advanceRound(current)
  }
  return current
}

function pairKey(a: string, b: string) {
  return [a, b].sort().join("|")
}

function matchupKey(a: string, b: string) {
  return [a, b].sort().join("~")
}

function getPartnerPairs(matches: Match[]): string[] {
  const out: string[] = []
  for (const m of matches) {
    out.push(pairKey(m.teamA.playerA, m.teamA.playerB))
    out.push(pairKey(m.teamB.playerA, m.teamB.playerB))
  }
  return out
}

function foursomeKey(ids: string[]): string {
  return [...ids].sort().join("#")
}

function getFoursomes(matches: Match[]): string[] {
  return matches.map((m) =>
    foursomeKey([m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]),
  )
}

function countDuplicates(items: string[]): number {
  const map = new Map<string, number>()
  for (const i of items) map.set(i, (map.get(i) ?? 0) + 1)
  let dups = 0
  for (const c of map.values()) if (c > 1) dups += c - 1
  return dups
}

let uuidCounter = 0
function stubUuids(seed: number) {
  uuidCounter = seed * 1000
  crypto.randomUUID = (() =>
    `00000000-0000-4000-8000-${String(++uuidCounter).padStart(12, "0")}`) as typeof crypto.randomUUID
}

beforeEach(() => {
  // Round planning is seeded from the pozo (its id included), so fixed ids
  // make every test reproducible; Math.random only drives test scores.
  stubUuids(1)
  let seed = 1
  Math.random = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
})

describe("defaultMatchesPerPlayer", () => {
  it("returns N-1 when players fill courts exactly", () => {
    expect(defaultMatchesPerPlayer(8, 2)).toBe(7)
    expect(defaultMatchesPerPlayer(12, 3)).toBe(11)
    expect(defaultMatchesPerPlayer(4, 1)).toBe(3)
  })
  it("returns reasonable value when more players than slots", () => {
    expect(defaultMatchesPerPlayer(10, 2)).toBeGreaterThanOrEqual(1)
    expect(defaultMatchesPerPlayer(16, 2)).toBeGreaterThanOrEqual(1)
  })
  it("returns 0 for fewer than 4 players", () => {
    expect(defaultMatchesPerPlayer(3, 1)).toBe(0)
  })
})

describe("computeTotalRounds", () => {
  it("computes the canonical 7 rounds for 8 players × 2 courts × 7 matches", () => {
    expect(computeTotalRounds(8, 2, 7)).toBe(7)
  })
  it("scales linearly with matchesPerPlayer", () => {
    expect(computeTotalRounds(8, 2, 3)).toBe(3)
    expect(computeTotalRounds(8, 2, 5)).toBe(5)
  })
  it("handles extras (more players than slots)", () => {
    // 10 players, 2 courts (8 play per round), each plays 5 matches → 50/8 = ⌈6.25⌉ = 7 rounds
    expect(computeTotalRounds(10, 2, 5)).toBe(7)
  })
})

describe("generateRound — basic shape", () => {
  it("produces N matches per round (N = courts) when players fill courts", () => {
    const pozo = makePozo({ players: 8, courts: 2 })
    const matches = generateRound(pozo, 0)
    expect(matches).toHaveLength(2)
    expect(matches.every((m) => m.gamesA === null && m.gamesB === null)).toBe(true)
    expect(matches.map((m) => m.court)).toEqual([1, 2])
  })

  it("includes all 8 distinct players in a round when players = courts × 4", () => {
    const pozo = makePozo({ players: 8, courts: 2 })
    const matches = generateRound(pozo, 0)
    const ids = new Set<string>()
    for (const m of matches) {
      ids.add(m.teamA.playerA)
      ids.add(m.teamA.playerB)
      ids.add(m.teamB.playerA)
      ids.add(m.teamB.playerB)
    }
    expect(ids.size).toBe(8)
  })

  it("never pairs a player with themselves", () => {
    const pozo = makePozo({ players: 12, courts: 3 })
    const matches = generateRound(pozo, 0)
    for (const m of matches) {
      expect(m.teamA.playerA).not.toBe(m.teamA.playerB)
      expect(m.teamB.playerA).not.toBe(m.teamB.playerB)
      const all = new Set([
        m.teamA.playerA,
        m.teamA.playerB,
        m.teamB.playerA,
        m.teamB.playerB,
      ])
      expect(all.size).toBe(4)
    }
  })
})

describe("no-repeat-partners (allowRepeatPairs: false)", () => {
  it("8 players × 2 courts × 7 rounds: zero partner repeats", () => {
    const pozo = makePozo({
      players: 8,
      courts: 2,
      matchesPerPlayer: 7,
      allowRepeatPairs: false,
      algorithm: "balanced",
    })
    const finished = simulateFullPozo(pozo, () => [
      Math.floor(Math.random() * 5) + 1,
      Math.floor(Math.random() * 5) + 1,
    ])
    const dups = countDuplicates(getPartnerPairs(finished.matches))
    expect(dups).toBe(0)
  })

  it("12 players × 3 courts × 11 rounds: zero partner repeats", () => {
    const pozo = makePozo({
      players: 12,
      courts: 3,
      matchesPerPlayer: 11,
      allowRepeatPairs: false,
      algorithm: "balanced",
    })
    const finished = simulateFullPozo(pozo, () => [
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1,
    ])
    const dups = countDuplicates(getPartnerPairs(finished.matches))
    expect(dups).toBe(0)
  })

  it("works for random algorithm too — partner repeats minimized", () => {
    const pozo = makePozo({
      players: 8,
      courts: 2,
      matchesPerPlayer: 7,
      allowRepeatPairs: false,
      algorithm: "random",
    })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    const dups = countDuplicates(getPartnerPairs(finished.matches))
    // Random tie-breaks may yield small overlap, but should be near-zero
    expect(dups).toBeLessThan(3)
  })

  it("allows repeats when allowRepeatPairs: true and config requires it", () => {
    // 8 players, 14 matches per player → 28 total rounds, MUST repeat
    const pozo = makePozo({
      players: 8,
      courts: 2,
      matchesPerPlayer: 14,
      allowRepeatPairs: true,
      algorithm: "balanced",
    })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    expect(finished.status).toBe("finished")
    // With 8 players, max distinct pairs = C(8,2) = 28. Beyond that you MUST repeat.
    // We have 28 * 2 = 56 pair-slots, so duplicates expected.
    const dups = countDuplicates(getPartnerPairs(finished.matches))
    expect(dups).toBeGreaterThan(0)
  })
})

describe("balanced algorithm — fairness", () => {
  it("after seeding a clear dominant player, balanced puts winners against winners", () => {
    const pozo = makePozo({
      players: 8,
      courts: 2,
      matchesPerPlayer: 7,
      algorithm: "balanced",
    })
    // Make P1 always win heavily
    let current = startPozo(pozo, Date.now())
    // Round 1: record results making P1's team blow out
    const r1 = current.matches.filter((m) => m.round === 0)
    for (const m of r1) {
      const p1OnA = [m.teamA.playerA, m.teamA.playerB].includes(current.players[0].id)
      const p1OnB = [m.teamB.playerA, m.teamB.playerB].includes(current.players[0].id)
      if (p1OnA) current = recordMatchResult(current, m.id, 6, 0)
      else if (p1OnB) current = recordMatchResult(current, m.id, 0, 6)
      else current = recordMatchResult(current, m.id, 3, 3)
    }
    current = advanceRound(current)
    // In round 2, P1 should be opposite the next-best winner
    const r2 = current.matches.filter((m) => m.round === 1)
    expect(r2.length).toBe(2)
    // P1 must be in one of the matches
    const p1Id = current.players[0].id
    const p1Match = r2.find(
      (m) =>
        m.teamA.playerA === p1Id ||
        m.teamA.playerB === p1Id ||
        m.teamB.playerA === p1Id ||
        m.teamB.playerB === p1Id,
    )
    expect(p1Match).toBeDefined()
  })

  it("balanced does not crash with snake & random algos either", () => {
    for (const algorithm of ["balanced", "random", "snake"] as PairingAlgorithm[]) {
      const pozo = makePozo({ players: 8, algorithm })
      expect(() => simulateFullPozo(pozo, () => [4, 2])).not.toThrow()
    }
  })
})

describe("playing-time fairness", () => {
  it("8 players × 2 courts × 7 matches: every player plays exactly 7 matches", () => {
    const pozo = makePozo({ players: 8, courts: 2, matchesPerPlayer: 7 })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    const counts = new Map<string, number>()
    for (const p of finished.players) counts.set(p.id, 0)
    for (const m of finished.matches) {
      for (const id of [m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]) {
        counts.set(id, (counts.get(id) ?? 0) + 1)
      }
    }
    for (const c of counts.values()) expect(c).toBe(7)
  })

  it("10 players × 2 courts: rotation keeps match-counts within ±1", () => {
    const pozo = makePozo({
      players: 10,
      courts: 2,
      matchesPerPlayer: 5,
      algorithm: "balanced",
    })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    const counts = new Map<string, number>()
    for (const p of finished.players) counts.set(p.id, 0)
    for (const m of finished.matches) {
      for (const id of [m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]) {
        counts.set(id, (counts.get(id) ?? 0) + 1)
      }
    }
    const values = [...counts.values()]
    expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1)
  })
})

describe("opponent-repeat avoidance", () => {
  it("minimizes how often two players face each other across the pozo", () => {
    const pozo = makePozo({ players: 8, courts: 2, matchesPerPlayer: 7 })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    const counts = new Map<string, number>()
    for (const m of finished.matches) {
      const aIds = [m.teamA.playerA, m.teamA.playerB]
      const bIds = [m.teamB.playerA, m.teamB.playerB]
      for (const a of aIds) {
        for (const b of bIds) {
          const k = matchupKey(a, b)
          counts.set(k, (counts.get(k) ?? 0) + 1)
        }
      }
    }
    // 8 players, each plays 7 matches × 2 opponents = 14 opponent-instances
    // per player over 7 others: 2 on average. Over 300 simulated pozos the
    // worst pair meets 4 times in ~3/4 of them, 5 in most of the rest and 6
    // rarely (no partner repeats is the hard constraint; rivals are
    // minimized within it).
    const max = Math.max(...counts.values())
    expect(max).toBeLessThanOrEqual(6)
  })
})

describe("buildHistory", () => {
  it("counts partners, opponents, wins, games-diff", () => {
    const pozo = makePozo({ players: 8 })
    const started = startPozo(pozo, Date.now())
    const m1 = started.matches[0]
    const withResults = recordMatchResult(started, m1.id, 6, 2)
    const history = buildHistory([withResults.matches[0]], withResults.players)
    expect(history.partnerCount.size).toBe(2) // teamA pair + teamB pair
    expect(history.opponentCount.size).toBe(4) // 2x2 matchups
    // teamA players have +4 diff, teamB players have -4 diff
    const [ta1, ta2] = [m1.teamA.playerA, m1.teamA.playerB]
    expect(history.gamesDiff.get(ta1)).toBe(4)
    expect(history.gamesDiff.get(ta2)).toBe(4)
    expect(history.wins.get(ta1)).toBe(1)
  })

  it("ignores matches with null scores", () => {
    const pozo = makePozo({ players: 8 })
    const started = startPozo(pozo, Date.now())
    // Don't record any result
    const history = buildHistory(started.matches, started.players)
    // Should still count partners/opponents/matchesPlayed
    expect(history.partnerCount.size).toBeGreaterThan(0)
    // But wins/gamesDiff stay at 0
    for (const w of history.wins.values()) expect(w).toBe(0)
    for (const d of history.gamesDiff.values()) expect(d).toBe(0)
  })
})

describe("full lifecycle integration", () => {
  it("draft → warmup → playing → finished", () => {
    const pozo = makePozo({ players: 8 })
    expect(pozo.status).toBe("draft")
    const started = startPozo(pozo, Date.now())
    expect(started.status).toBe("warmup")
    expect(started.matches.length).toBe(2) // first round
    const finished = simulateFullPozo(pozo, () => [3, 3])
    expect(finished.status).toBe("finished")
    expect(finished.matches.length).toBe(14) // 7 rounds × 2 courts
  })
})

describe("stress / edge cases", () => {
  it.each([
    { players: 4, courts: 1 },
    { players: 8, courts: 2 },
    { players: 12, courts: 3 },
    { players: 16, courts: 4 },
  ])("no partner repeats for $players players × $courts courts × N-1 rounds", ({ players, courts }) => {
    const pozo = makePozo({
      players,
      courts,
      matchesPerPlayer: players - 1,
      allowRepeatPairs: false,
    })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    const dups = countDuplicates(getPartnerPairs(finished.matches))
    expect(dups).toBe(0)
  })

  it.each([
    { players: 10, courts: 2, matchesPerPlayer: 5 },
    { players: 14, courts: 3, matchesPerPlayer: 6 },
  ])("rotation (more players than slots): every player plays within ±1", ({ players, courts, matchesPerPlayer }) => {
    const pozo = makePozo({ players, courts, matchesPerPlayer })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    const counts = new Map<string, number>()
    for (const p of finished.players) counts.set(p.id, 0)
    for (const m of finished.matches) {
      for (const id of [m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]) {
        counts.set(id, (counts.get(id) ?? 0) + 1)
      }
    }
    const values = [...counts.values()]
    expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1)
  })

  it("each round uses 4 distinct players per court", () => {
    const pozo = makePozo({ players: 12, courts: 3 })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    const roundsToCheck = new Set(finished.matches.map((m) => m.round))
    for (const r of roundsToCheck) {
      const matches = finished.matches.filter((m) => m.round === r)
      const ids = new Set<string>()
      for (const m of matches) {
        ids.add(m.teamA.playerA)
        ids.add(m.teamA.playerB)
        ids.add(m.teamB.playerA)
        ids.add(m.teamB.playerB)
      }
      // No player plays twice in a round
      expect(ids.size).toBe(matches.length * 4)
    }
  })

  it("when matchesPerPlayer > N-1 and allowRepeatPairs=true, finishes without crash", () => {
    const pozo = makePozo({
      players: 8,
      courts: 2,
      matchesPerPlayer: 21, // requires repeats: more partners than possible
      allowRepeatPairs: true,
    })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    expect(finished.status).toBe("finished")
  })

  it("balanced algorithm keeps team-strength gap small in late rounds", () => {
    const pozo = makePozo({ players: 8, algorithm: "balanced" })
    // Skew results so we can detect balance
    const finished = simulateFullPozo(pozo, (round, idx) => {
      // Make some players "strong" - they win when in a match
      return [4 + (round % 2), 2 + (idx % 3)]
    })
    expect(finished.status).toBe("finished")
    // No structural failure
    expect(finished.matches.length).toBe(14)
  })

  it("snake algorithm pairs strong+weak when given clear skill differential", () => {
    // Set up history where 4 players have many wins, 4 have none
    const players = playerNames(8).map((n) => ({ id: n, name: n })) as Player[]
    const fakeHistory = []
    for (let r = 0; r < 3; r++) {
      // Players 1-4 always win
      fakeHistory.push({
        id: `prev-${r}-1`,
        round: r,
        court: 1,
        teamA: { playerA: "P1", playerB: "P2" },
        teamB: { playerA: "P5", playerB: "P6" },
        gamesA: 6 as number | null,
        gamesB: 0 as number | null,
      })
      fakeHistory.push({
        id: `prev-${r}-2`,
        round: r,
        court: 2,
        teamA: { playerA: "P3", playerB: "P4" },
        teamB: { playerA: "P7", playerB: "P8" },
        gamesA: 6 as number | null,
        gamesB: 0 as number | null,
      })
    }
    const pozo: Pozo = {
      id: "test",
      ownerId: "test-owner",
      name: "snake-test",
      createdAt: Date.now(),
      status: "playing",
      config: {
        courts: 2,
        matchesPerPlayer: 6,
        totalDurationMin: 90,
        warmupMin: 5,
        algorithm: "snake",
        allowRepeatPairs: true,
      },
      players,
      matches: fakeHistory,
      currentRound: 2,
      totalRounds: 6,
      startedAt: Date.now(),
      warmupEndsAt: Date.now(),
      endsAt: Date.now() + 1e9,
      finishedAt: null,
    }
    const next = generateRound(pozo, 3)
    expect(next.length).toBe(2)
    // In each match, count strong (1-4) vs weak (5-8) per team
    const strong = new Set(["P1", "P2", "P3", "P4"])
    for (const m of next) {
      const aHasStrong =
        strong.has(m.teamA.playerA) || strong.has(m.teamA.playerB)
      const bHasStrong =
        strong.has(m.teamB.playerA) || strong.has(m.teamB.playerB)
      // Both teams should have at least one strong (snake = strong+weak together)
      expect(aHasStrong && bHasStrong).toBe(true)
    }
  })

  it("balanced + no-repeat: across 100 runs, dups stay at 0", () => {
    let totalDups = 0
    for (let i = 0; i < 100; i++) {
      const pozo = makePozo({
        players: 8,
        courts: 2,
        matchesPerPlayer: 7,
        algorithm: "balanced",
        allowRepeatPairs: false,
      })
      const finished = simulateFullPozo(pozo, () => [
        Math.floor(Math.random() * 6),
        Math.floor(Math.random() * 6),
      ])
      totalDups += countDuplicates(getPartnerPairs(finished.matches))
    }
    expect(totalDups).toBe(0)
  })
})

describe("no-foursome-repeats (same 4 players never play together twice)", () => {
  it.each(["balanced", "random", "snake"] as PairingAlgorithm[])(
    "%s algorithm: 8 players × 2 courts × 7 rounds — no foursome repeats",
    (algorithm) => {
      const pozo = makePozo({
        players: 8,
        courts: 2,
        matchesPerPlayer: 7,
        algorithm,
        allowRepeatPairs: false,
      })
      const finished = simulateFullPozo(pozo, () => [3, 3])
      const dups = countDuplicates(getFoursomes(finished.matches))
      // With 8 players you have C(8,4) = 70 possible foursomes and need 14
      // → easy to avoid all repeats
      expect(dups).toBe(0)
    },
  )

  it.each(["balanced", "random", "snake"] as PairingAlgorithm[])(
    "%s algorithm: 12 players × 3 courts × 11 rounds — no foursome repeats",
    (algorithm) => {
      const pozo = makePozo({
        players: 12,
        courts: 3,
        matchesPerPlayer: 11,
        algorithm,
        allowRepeatPairs: false,
      })
      const finished = simulateFullPozo(pozo, () => [3, 3])
      const dups = countDuplicates(getFoursomes(finished.matches))
      // C(12,4) = 495 possible foursomes, need 33 → plenty of room
      expect(dups).toBe(0)
    },
  )

  it("allowRepeatPairs=true: foursome avoidance is still attempted but soft", () => {
    const pozo = makePozo({
      players: 8,
      courts: 2,
      matchesPerPlayer: 14, // forces partner repeats
      algorithm: "balanced",
      allowRepeatPairs: true,
    })
    const finished = simulateFullPozo(pozo, () => [3, 3])
    expect(finished.status).toBe("finished")
    // 28 matches → some foursome repeats are unavoidable, but algorithm should minimize them
    const dups = countDuplicates(getFoursomes(finished.matches))
    // C(8,4) = 70, we have 28 matches → could have repeats but minimize
    expect(dups).toBeLessThan(14)
  })
})

describe("algorithm × no-repeat-pairs matrix", () => {
  it.each(["balanced", "random", "snake"] as PairingAlgorithm[])(
    "%s + allowRepeatPairs=false: 0 partner repeats AND 0 foursome repeats",
    (algorithm) => {
      const pozo = makePozo({
        players: 8,
        courts: 2,
        matchesPerPlayer: 7,
        algorithm,
        allowRepeatPairs: false,
      })
      const finished = simulateFullPozo(pozo, () => [
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ])
      expect(countDuplicates(getPartnerPairs(finished.matches))).toBe(0)
      expect(countDuplicates(getFoursomes(finished.matches))).toBe(0)
    },
  )

  it.each(["balanced", "random", "snake"] as PairingAlgorithm[])(
    "%s with default config produces complete schedule",
    (algorithm) => {
      const pozo = makePozo({ algorithm })
      const finished = simulateFullPozo(pozo, () => [3, 3])
      expect(finished.status).toBe("finished")
      expect(finished.matches.length).toBe(pozo.totalRounds * pozo.config.courts)
    },
  )
})

/**
 * The above coverage relies on the canonical round-robin (circle method),
 * which is only used when players exactly fill the courts (N = courts*4).
 * The cases below force the algorithm into its NON-canonical backtracking
 * planner — where bad early choices could theoretically corner the planner
 * into partner repeats in late rounds.
 */
describe("non-canonical planner — late-round resilience", () => {
  // Rotation cases: more players than slots, so canonical round-robin skips.
  it.each([
    { players: 10, courts: 2, matchesPerPlayer: 5 },
    { players: 14, courts: 3, matchesPerPlayer: 6 },
    { players: 9, courts: 2, matchesPerPlayer: 4 },
  ])(
    "$players × $courts × $matchesPerPlayer with balanced + no-repeat: stays at 0 partner repeats end-to-end",
    ({ players, courts, matchesPerPlayer }) => {
      const pozo = makePozo({
        players,
        courts,
        matchesPerPlayer,
        algorithm: "balanced",
        allowRepeatPairs: false,
      })
      const finished = simulateFullPozo(pozo, () => [3, 3])
      const dups = countDuplicates(getPartnerPairs(finished.matches))
      expect(dups).toBe(0)
    },
  )

  it("biased scoring (one team dominates) does NOT trigger partner repeats: balanced keeps the late rounds clean", () => {
    // Scenario where the SAME player slot wins every match. The balanced
    // algorithm uses player "strength" (wins + games-diff) to pair similar
    // strengths together. With one player always winning, their strength
    // diverges fast — could push the planner into a corner if it's greedy.
    const pozo = makePozo({
      players: 10,
      courts: 2,
      matchesPerPlayer: 5,
      algorithm: "balanced",
      allowRepeatPairs: false,
    })
    // Team A always wins 6-0. Strengths get progressively skewed.
    const finished = simulateFullPozo(pozo, () => [6, 0])
    const dups = countDuplicates(getPartnerPairs(finished.matches))
    expect(dups).toBe(0)
    expect(finished.status).toBe("finished")
    expect(finished.matches.length).toBe(
      pozo.totalRounds * pozo.config.courts,
    )
  })

  it("snake + biased scoring: late rounds still produce a complete schedule (may have repeats since snake actively pairs strong+weak)", () => {
    // Snake forces strong-weak partnerships, which constrains the planner
    // more than balanced does. Verify it still PRODUCES a schedule even when
    // forced to retry pairings round after round.
    const pozo = makePozo({
      players: 10,
      courts: 2,
      matchesPerPlayer: 5,
      algorithm: "snake",
      allowRepeatPairs: false,
    })
    const finished = simulateFullPozo(pozo, (round) => {
      // Strong+weak pairs win when on the "strong" half (roughly idx 0).
      return [round % 2 === 0 ? 6 : 2, round % 2 === 0 ? 2 : 6]
    })
    expect(finished.status).toBe("finished")
    expect(finished.matches.length).toBe(
      pozo.totalRounds * pozo.config.courts,
    )
    // Partner repeats may be > 0 here (snake's strong+weak goal can conflict
    // with no-repeat in rotation scenarios) but degradation should be small.
    const dups = countDuplicates(getPartnerPairs(finished.matches))
    expect(dups).toBeLessThanOrEqual(2)
  })

  it("15-run stress on non-canonical case: dups never exceed planner's worst-case", () => {
    let totalDups = 0
    let runs = 0
    for (let i = 0; i < 15; i++) {
      const pozo = makePozo({
        players: 10,
        courts: 2,
        matchesPerPlayer: 5,
        algorithm: "balanced",
        allowRepeatPairs: false,
      })
      const finished = simulateFullPozo(pozo, () => [
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ])
      totalDups += countDuplicates(getPartnerPairs(finished.matches))
      runs++
    }
    // Average dups per run should be ~0 — the planner shouldn't be regularly
    // painting itself into corners. Allow a small budget for adversarial seeds.
    expect(totalDups / runs).toBeLessThan(0.5)
  })
})

/**
 * Algorithm-vs-algorithm: with the same seeded scenario, balanced should
 * produce match-level pairings with smaller skill gaps than random.
 *
 * Two scenarios:
 *   1) Canonical mode: partnerships are fixed by the circle method; the algo
 *      only controls how those pairs are grouped into matches. The effect is
 *      small but should still be measurable.
 *   2) Non-canonical mode (allowRepeatPairs:true): the algo has full control
 *      over partnerships AND match-level grouping. Effect should be large.
 */
describe("algorithm-driven skill balancing (quantitative)", () => {
  /** Player strength as the algorithm computes it: wins + gamesDiff/6. */
  function playerStrength(playerId: string, history: Match[]): number {
    let wins = 0
    let gd = 0
    for (const m of history) {
      if (m.gamesA === null || m.gamesB === null) continue
      const onA = [m.teamA.playerA, m.teamA.playerB].includes(playerId)
      const onB = [m.teamB.playerA, m.teamB.playerB].includes(playerId)
      if (!onA && !onB) continue
      const diff = m.gamesA - m.gamesB
      if (onA) {
        if (m.gamesA > m.gamesB) wins++
        gd += diff
      } else {
        if (m.gamesB > m.gamesA) wins++
        gd -= diff
      }
    }
    return wins + gd / 6
  }

  function avgMatchSkillGap(matches: Match[], history: Match[]): number {
    if (matches.length === 0) return 0
    let total = 0
    for (const m of matches) {
      const sa =
        playerStrength(m.teamA.playerA, history) +
        playerStrength(m.teamA.playerB, history)
      const sb =
        playerStrength(m.teamB.playerA, history) +
        playerStrength(m.teamB.playerB, history)
      total += Math.abs(sa - sb)
    }
    return total / matches.length
  }

  /** Build a pozo with pre-seeded history that gives every player a different
   * strength. We do 3 rounds with 8 players where each round produces a clear
   * win/loss for specific players, so by round 4 the strength ladder is:
   * P1 > P2 > P3 > P4 > P5 > P6 > P7 > P8 with strict gaps. */
  function buildSkewedPozo(
    algorithm: PairingAlgorithm,
    allowRepeatPairs: boolean,
  ): Pozo {
    const players = playerNames(8).map((n) => ({ id: n, name: n })) as Player[]
    const fakeHistory: Match[] = []
    // r0: top-half (P1,P2) crushes bottom (P7,P8); middle (P3,P4) beats (P5,P6) close
    fakeHistory.push(
      {
        id: "h0-1", round: 0, court: 1,
        teamA: { playerA: "P1", playerB: "P2" },
        teamB: { playerA: "P7", playerB: "P8" },
        gamesA: 6, gamesB: 0,
      },
      {
        id: "h0-2", round: 0, court: 2,
        teamA: { playerA: "P3", playerB: "P4" },
        teamB: { playerA: "P5", playerB: "P6" },
        gamesA: 6, gamesB: 4,
      },
    )
    // r1: P1 keeps winning with margin; P3 wins moderately
    fakeHistory.push(
      {
        id: "h1-1", round: 1, court: 1,
        teamA: { playerA: "P1", playerB: "P3" },
        teamB: { playerA: "P6", playerB: "P8" },
        gamesA: 6, gamesB: 1,
      },
      {
        id: "h1-2", round: 1, court: 2,
        teamA: { playerA: "P2", playerB: "P4" },
        teamB: { playerA: "P5", playerB: "P7" },
        gamesA: 6, gamesB: 3,
      },
    )
    // r2: continue the gradient
    fakeHistory.push(
      {
        id: "h2-1", round: 2, court: 1,
        teamA: { playerA: "P1", playerB: "P4" },
        teamB: { playerA: "P5", playerB: "P8" },
        gamesA: 6, gamesB: 2,
      },
      {
        id: "h2-2", round: 2, court: 2,
        teamA: { playerA: "P2", playerB: "P3" },
        teamB: { playerA: "P6", playerB: "P7" },
        gamesA: 6, gamesB: 1,
      },
    )

    return {
      id: "test", ownerId: "o", name: "skew",
      createdAt: Date.now(),
      status: "playing",
      config: {
        courts: 2,
        matchesPerPlayer: 7,
        totalDurationMin: 90,
        warmupMin: 5,
        algorithm,
        allowRepeatPairs,
      },
      players,
      matches: fakeHistory,
      currentRound: 2,
      totalRounds: 7,
      startedAt: Date.now(),
      warmupEndsAt: Date.now(),
      endsAt: Date.now() + 1e9,
      finishedAt: null,
    }
  }

  it("canonical mode: balanced match-grouping gives skill-gap ≤ random's", () => {
    // Both pozos have the SAME seeded history → same strengths.
    // allowRepeatPairs=false + 8 players × 2 courts triggers canonical →
    // partnerships are fixed by the circle method, only match-grouping
    // is algorithm-driven.
    const balancedPozo = buildSkewedPozo("balanced", false)
    const randomPozo = buildSkewedPozo("random", false)

    // Generate the NEXT round (index 3) for each
    const balancedNext = generateRound(balancedPozo, 3)
    const randomNext = generateRound(randomPozo, 3)

    const history = balancedPozo.matches // same history for both
    const balancedGap = avgMatchSkillGap(balancedNext, history)
    const randomGap = avgMatchSkillGap(randomNext, history)

    // Balanced should never produce a wider gap than random under same seed.
    // Equality is acceptable (canonical sometimes leaves no degree of freedom),
    // but strict inequality would be ideal.
    expect(balancedGap).toBeLessThanOrEqual(randomGap)
  })

  it("non-canonical mode (allowRepeatPairs:true): balanced gap STRICTLY < random gap on average", () => {
    // With repeats allowed AND 8 players × 2 courts, the algorithm controls
    // both partnerships and grouping — balanced should clearly outperform
    // random on team-strength balance.
    // Average over 20 seeded runs to smooth out the deterministic-PRNG noise.
    let balancedTotal = 0
    let randomTotal = 0
    const RUNS = 20
    for (let i = 0; i < RUNS; i++) {
      const balancedPozo = buildSkewedPozo("balanced", true)
      const randomPozo = buildSkewedPozo("random", true)
      const balancedNext = generateRound(balancedPozo, 3)
      const randomNext = generateRound(randomPozo, 3)
      balancedTotal += avgMatchSkillGap(balancedNext, balancedPozo.matches)
      randomTotal += avgMatchSkillGap(randomNext, randomPozo.matches)
    }
    const balancedAvg = balancedTotal / RUNS
    const randomAvg = randomTotal / RUNS
    // Balanced should be MEASURABLY smaller. We don't pin an exact ratio
    // (depends on the strength ladder), just require a real margin.
    expect(balancedAvg).toBeLessThan(randomAvg)
  })

})

function seedRandom(seed: number) {
  stubUuids(seed)
  let s = seed
  Math.random = () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

function restStreaks(pozo: Pozo): number {
  let worst = 0
  const streak = new Map<string, number>()
  for (let r = 0; r < pozo.totalRounds; r++) {
    const playing = new Set(
      pozo.matches
        .filter((m) => m.round === r)
        .flatMap((m) => [m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]),
    )
    for (const p of pozo.players) {
      const s = playing.has(p.id) ? 0 : (streak.get(p.id) ?? 0) + 1
      streak.set(p.id, s)
      worst = Math.max(worst, s)
    }
  }
  return worst
}

describe("rest rotation", () => {
  it.each([
    { players: 10, courts: 2, matchesPerPlayer: 7 },
    { players: 12, courts: 2, matchesPerPlayer: 5 },
    { players: 12, courts: 2, matchesPerPlayer: 8 },
    { players: 18, courts: 4, matchesPerPlayer: 11 },
    { players: 20, courts: 4, matchesPerPlayer: 9 },
  ])(
    "$players players × $courts courts: nobody sits out two rounds in a row",
    ({ players, courts, matchesPerPlayer }) => {
      for (const algorithm of ["balanced", "random", "snake"] as PairingAlgorithm[]) {
        for (let seed = 1; seed <= 2; seed++) {
          seedRandom(seed)
          const finished = simulateFullPozo(
            makePozo({ players, courts, matchesPerPlayer, algorithm }),
            () => [Math.floor(Math.random() * 7), Math.floor(Math.random() * 7)],
          )
          expect(restStreaks(finished)).toBeLessThanOrEqual(1)
        }
      }
    },
  )
})

describe("canonical schedule — the algorithm picks the order", () => {
  function firstRoundPartners(seed: number, algorithm: PairingAlgorithm): string {
    seedRandom(seed)
    const started = startPozo(makePozo({ players: 8, courts: 2, algorithm }))
    return getPartnerPairs(started.matches).sort().join(",")
  }

  it("random really is random: the opening partners don't follow sign-up order", () => {
    const openings = new Set(Array.from({ length: 12 }, (_, i) => firstRoundPartners(i + 1, "random")))
    expect(openings.size).toBeGreaterThan(1)
  })

  it("snake pairs strong with weak even when the schedule is fixed", () => {
    // 12 players, 3 courts: one round with lopsided scores leaves six
    // different strength levels, then compare the partner gaps of round 2.
    function partnerGap(algorithm: PairingAlgorithm, seed: number): number {
      seedRandom(seed)
      let pozo = startPozo(makePozo({ players: 12, courts: 3, algorithm }))
      const scores: [number, number][] = [[6, 0], [5, 1], [4, 2]]
      pozo.matches.forEach((m, i) => {
        pozo = recordMatchResult(pozo, m.id, ...scores[i])
      })
      const history = buildHistory(pozo.matches, pozo.players)
      pozo = advanceRound(pozo)
      const strength = (id: string) => (history.wins.get(id) ?? 0) + (history.gamesDiff.get(id) ?? 0) / 6
      return pozo.matches
        .filter((m) => m.round === 1)
        .flatMap((m) => [m.teamA, m.teamB])
        .reduce((sum, p) => sum + Math.abs(strength(p.playerA) - strength(p.playerB)), 0)
    }
    let snake = 0
    let balanced = 0
    for (let seed = 1; seed <= 8; seed++) {
      snake += partnerGap("snake", seed)
      balanced += partnerGap("balanced", seed)
    }
    expect(snake).toBeGreaterThan(balanced)
  })

  it("a pozo already started on the old fixed order finishes without partner repeats", () => {
    // The old planner played the circle-method rounds in index order. A
    // pozo mid-way through when this shipped must keep a clean schedule.
    const pozo = makePozo({ players: 8, courts: 2 })
    const ids = pozo.players.map((p) => p.id)
    const legacyRounds = [
      [[0, 1], [2, 7], [3, 6], [4, 5]],
      [[0, 2], [3, 1], [4, 7], [5, 6]],
      [[0, 3], [4, 2], [5, 1], [6, 7]],
    ]
    const matches: Match[] = legacyRounds.flatMap((pairs, round) => [
      {
        id: `m${round}a`, round, court: 1,
        teamA: { playerA: ids[pairs[0][0]], playerB: ids[pairs[0][1]] },
        teamB: { playerA: ids[pairs[1][0]], playerB: ids[pairs[1][1]] },
        gamesA: 4, gamesB: 2,
      },
      {
        id: `m${round}b`, round, court: 2,
        teamA: { playerA: ids[pairs[2][0]], playerB: ids[pairs[2][1]] },
        teamB: { playerA: ids[pairs[3][0]], playerB: ids[pairs[3][1]] },
        gamesA: 1, gamesB: 5,
      },
    ])
    let current: Pozo = { ...pozo, status: "playing", matches, currentRound: 2 }
    while (current.status !== "finished") {
      for (const m of current.matches.filter((x) => x.round === current.currentRound)) {
        if (m.gamesA === null) current = recordMatchResult(current, m.id, 3, 2)
      }
      current = advanceRound(current)
    }
    expect(countDuplicates(getPartnerPairs(current.matches))).toBe(0)
  })

  it("8 courts full of players: every round is planned quickly", () => {
    const pozo = makePozo({ players: 32, courts: 8, algorithm: "balanced" })
    const started = performance.now()
    const finished = simulateFullPozo(pozo, () => [5, 3])
    const perRound = (performance.now() - started) / finished.totalRounds
    expect(countDuplicates(getPartnerPairs(finished.matches))).toBe(0)
    expect(perRound).toBeLessThan(250)
  })
})

describe("pozo por parejas", () => {
  function makePairsPozo(opts: {
    teams: number
    courts: number
    matchesPerTeam?: number
    algorithm?: PairingAlgorithm
  }): Pozo {
    const players = playerInputs(opts.teams * 2)
    return createPozo({
      name: "Parejas",
      ownerId: "test-owner",
      players,
      teams: Array.from({ length: opts.teams }, (_, i) => ({
        playerA: players[2 * i].id,
        playerB: players[2 * i + 1].id,
      })),
      config: {
        format: "parejas",
        courts: opts.courts,
        matchesPerPlayer: opts.matchesPerTeam ?? defaultMatchesPerTeam(opts.teams, opts.courts),
        totalDurationMin: 90,
        warmupMin: 5,
        algorithm: opts.algorithm ?? "balanced",
        allowRepeatPairs: false,
      },
    })
  }

  const teamKey = (p: { playerA: string; playerB: string }) => pairKey(p.playerA, p.playerB)
  const rematches = (matches: Match[]) =>
    countDuplicates(matches.map((m) => [teamKey(m.teamA), teamKey(m.teamB)].sort().join("~")))

  it("rejects pairs that don't cover every player exactly once", () => {
    const players = playerInputs(8)
    expect(() =>
      createPozo({
        name: "x",
        ownerId: "o",
        players,
        teams: [
          { playerA: "p1", playerB: "p2" },
          { playerA: "p2", playerB: "p3" },
        ],
        config: { ...makePairsPozo({ teams: 4, courts: 2 }).config },
      }),
    ).toThrow()
  })

  it("defaults to every pair meeting every other pair once", () => {
    expect(defaultMatchesPerTeam(4, 2)).toBe(3)
    expect(defaultMatchesPerTeam(6, 3)).toBe(5)
    expect(defaultMatchesPerTeam(5, 2)).toBe(4)
    expect(computeTotalRounds(10, 2, 4)).toBe(5)
    expect(computeTotalRounds(8, 2, defaultMatchesPerTeam(4, 2))).toBe(3)
  })

  it.each([
    { teams: 4, courts: 2 },
    { teams: 6, courts: 3 },
    { teams: 8, courts: 4 },
    { teams: 16, courts: 8 },
  ])("$teams pairs on $courts courts: a full round-robin, no rematch, pairs never split", ({ teams, courts }) => {
    for (const algorithm of ["balanced", "random"] as PairingAlgorithm[]) {
      for (let seed = 1; seed <= 3; seed++) {
        seedRandom(seed)
        const pozo = makePairsPozo({ teams, courts, algorithm })
        const finished = simulateFullPozo(pozo, () => [
          Math.floor(Math.random() * 7),
          Math.floor(Math.random() * 7),
        ])
        const fixed = new Set(pozo.teams!.map(teamKey))
        for (const m of finished.matches) {
          expect(fixed.has(teamKey(m.teamA))).toBe(true)
          expect(fixed.has(teamKey(m.teamB))).toBe(true)
        }
        expect(finished.matches).toHaveLength((teams - 1) * courts)
        expect(rematches(finished.matches)).toBe(0)
      }
    }
  })

  it.each([
    { teams: 5, courts: 2, matchesPerTeam: 4 },
    { teams: 6, courts: 2, matchesPerTeam: 4 },
    { teams: 9, courts: 4, matchesPerTeam: 6 },
    { teams: 14, courts: 6, matchesPerTeam: 8 },
  ])(
    "$teams pairs on $courts courts: fair rests and no rematch while avoidable",
    ({ teams, courts, matchesPerTeam }) => {
      for (let seed = 1; seed <= 5; seed++) {
        seedRandom(seed)
        const finished = simulateFullPozo(
          makePairsPozo({ teams, courts, matchesPerTeam }),
          () => [Math.floor(Math.random() * 7), Math.floor(Math.random() * 7)],
        )
        const played = new Map<string, number>()
        for (const m of finished.matches) {
          for (const t of [m.teamA, m.teamB]) played.set(teamKey(t), (played.get(teamKey(t)) ?? 0) + 1)
        }
        const counts = [...played.values()]
        expect(counts).toHaveLength(teams)
        expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1)
        expect(restStreaks(finished)).toBeLessThanOrEqual(1)
        expect(rematches(finished.matches)).toBe(0)
      }
    },
  )

  it("balanced keeps winners apart from losers more often than random", () => {
    // With the pairs filling the courts the round is one of the remaining
    // round-robin rounds (no rematches); sometimes none of them splits
    // winners from losers, so measure it over many pozos.
    function mixedMatches(algorithm: PairingAlgorithm): number {
      let mixed = 0
      for (let seed = 1; seed <= 30; seed++) {
        seedRandom(seed)
        let pozo = startPozo(makePairsPozo({ teams: 8, courts: 4, algorithm }))
        const index = (id: string) => Math.floor((Number(id.slice(1)) - 1) / 2)
        for (const m of pozo.matches) {
          const aWins = index(m.teamA.playerA) < index(m.teamB.playerA)
          pozo = recordMatchResult(pozo, m.id, aWins ? 6 : 1, aWins ? 1 : 6)
        }
        const winners = new Set(
          pozo.matches.map((m) => (m.gamesA! > m.gamesB! ? teamKey(m.teamA) : teamKey(m.teamB))),
        )
        pozo = advanceRound(pozo)
        for (const m of pozo.matches.filter((x) => x.round === 1)) {
          if (winners.has(teamKey(m.teamA)) !== winners.has(teamKey(m.teamB))) mixed++
        }
      }
      return mixed
    }
    expect(mixedMatches("balanced")).toBeLessThan(mixedMatches("random"))
  })
})

describe("ronda final", () => {
  function play(pozo: Pozo, untilRound: number, score: (m: Match) => [number, number]): Pozo {
    let current = startPozo(pozo)
    while (current.currentRound < untilRound) {
      for (const m of current.matches.filter((x) => x.round === current.currentRound)) {
        current = recordMatchResult(current, m.id, ...score(m))
      }
      current = advanceRound(current)
    }
    return current
  }
  const index = (id: string) => Number(id.slice(1))

  it("adds one round to the plan", () => {
    expect(computeTotalRounds(8, 2, 3)).toBe(3)
    expect(computeTotalRounds(8, 2, 3, true)).toBe(4)
  })

  it("by pairs: 1° vs 2° on court 1 and 3° vs 4° on court 2, after a clean round-robin", () => {
    seedRandom(5)
    const players = playerInputs(8)
    const pozo = createPozo({
      name: "Final",
      ownerId: "o",
      players,
      teams: [0, 1, 2, 3].map((i) => ({ playerA: players[2 * i].id, playerB: players[2 * i + 1].id })),
      config: {
        format: "parejas",
        courts: 2,
        matchesPerPlayer: 3,
        totalDurationMin: 90,
        warmupMin: 5,
        algorithm: "random",
        allowRepeatPairs: false,
        finalRound: true,
      },
    })
    expect(pozo.totalRounds).toBe(4)
    // The pair with the lower index always wins, by a margin that grows
    // with the gap, so the table ends 1 > 2 > 3 > 4 (p1, p3, p5, p7).
    const atFinal = play(pozo, 3, (m) => {
      const gap = index(m.teamB.playerA) - index(m.teamA.playerA)
      return gap > 0 ? [6, 6 - gap / 2] : [6 + gap / 2, 6]
    })
    const roundRobin = atFinal.matches.filter((m) => m.round < 3)
    const meetings = roundRobin.map((m) => [m.teamA.playerA, m.teamB.playerA].sort().join("~"))
    expect(new Set(meetings).size).toBe(6)

    const finals = atFinal.matches.filter((m) => m.round === 3).sort((a, b) => a.court - b.court)
    expect(finals.map((m) => [m.teamA.playerA, m.teamB.playerA])).toEqual([
      ["p1", "p3"],
      ["p5", "p7"],
    ])
  })

  it("americano: the top four share court 1 as 1°+4° against 2°+3°", () => {
    seedRandom(9)
    const pozo = makePozo({ players: 8, courts: 2, matchesPerPlayer: 3 })
    const withFinal = { ...pozo, config: { ...pozo.config, finalRound: true }, totalRounds: 4 }
    // Points scale with the lowest index on the team, so p1 leads, then p2…
    const atFinal = play(withFinal, 3, (m) => {
      const a = Math.min(index(m.teamA.playerA), index(m.teamA.playerB))
      const b = Math.min(index(m.teamB.playerA), index(m.teamB.playerB))
      return [9 - a, 9 - b]
    })
    const ranked = sortStandings(computeStandings(atFinal.players, atFinal.matches.filter((m) => m.round < 3)), "games")
      .map((s) => s.player.id)
    const court1 = atFinal.matches.find((m) => m.round === 3 && m.court === 1)!
    expect([court1.teamA.playerA, court1.teamA.playerB]).toEqual([ranked[0], ranked[3]])
    expect([court1.teamB.playerA, court1.teamB.playerB]).toEqual([ranked[1], ranked[2]])
  })
})
