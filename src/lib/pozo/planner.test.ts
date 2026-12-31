import { describe, expect, it, vi } from "vitest"

import { defaultMatchesPerPlayer, generateRound } from "./algorithms"
import { advanceRound, createPozo, recordMatchResult, startPozo } from "./factory"
import { seededRandom } from "./hash"
import { circleRounds, whistRounds } from "./planner"
import type { Match, PairingAlgorithm, Pozo, PozoConfig } from "./types"

// Whole pozos are played here, many times over, and CI is slower than a phone.
vi.setConfig({ testTimeout: 60_000 })

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${String(i).padStart(2, "0")}`)
const seatsOf = (m: Match) => [m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]
const pair = (a: string, b: string) => [a, b].sort().join("|")

function play(players: number, seed: number, config: Partial<PozoConfig> & { courts: number }, byPairs = false): Pozo {
  const list = ids(players)
  const random = seededRandom(`scores-${seed}`)
  let pozo = startPozo({
    ...createPozo({
      name: "Test",
      ownerId: "o",
      players: list.map((id) => ({ id, name: id })),
      ...(byPairs && {
        teams: Array.from({ length: players / 2 }, (_, i) => ({ playerA: list[2 * i], playerB: list[2 * i + 1] })),
      }),
      config: {
        format: byPairs ? "parejas" : "americano",
        matchesPerPlayer: defaultMatchesPerPlayer(players, config.courts),
        totalDurationMin: 90,
        warmupMin: 5,
        algorithm: "balanced",
        allowRepeatPairs: false,
        ...config,
      },
    }),
    id: `pozo-${seed}`,
  })
  while (pozo.status !== "finished") {
    for (const m of pozo.matches.filter((x) => x.round === pozo.currentRound)) {
      pozo = recordMatchResult(pozo, m.id, Math.floor(random() * 7), Math.floor(random() * 7))
    }
    pozo = advanceRound({ ...pozo, status: "playing" })
  }
  return pozo
}

function tally(matches: Match[]) {
  const partners = new Map<string, number>()
  const rivals = new Map<string, number>()
  const add = (table: Map<string, number>, key: string) => table.set(key, (table.get(key) ?? 0) + 1)
  for (const m of matches) {
    const [a, b, c, d] = seatsOf(m)
    add(partners, pair(a, b))
    add(partners, pair(c, d))
    for (const key of [pair(a, c), pair(a, d), pair(b, c), pair(b, d)]) add(rivals, key)
  }
  return { partners, rivals, met: new Set([...partners.keys(), ...rivals.keys()]) }
}

/** The most times anyone played on one same court. */
function mostOnACourt(pozo: Pozo): number {
  const times = new Map<string, number>()
  for (const m of pozo.matches) {
    for (const id of seatsOf(m)) times.set(`${id}@${m.court}`, (times.get(`${id}@${m.court}`) ?? 0) + 1)
  }
  return Math.max(...times.values())
}

const ALGORITHMS: PairingAlgorithm[] = ["balanced", "random", "snake"]

describe("whist tables", () => {
  it.each([4, 5, 8, 9, 12, 13, 16, 17, 20, 21, 24, 25, 28, 29, 32])(
    "%i players: everyone partners everyone once and faces everyone twice",
    (n) => {
      const rounds = whistRounds(ids(n))
      const matches = rounds.flatMap((round, r) =>
        round.map(([a, b, c, d]) => ({
          round: r,
          teamA: { playerA: a, playerB: b },
          teamB: { playerA: c, playerB: d },
        })),
      ) as Match[]
      for (const round of rounds) expect(new Set(round.flat()).size).toBe(n - (n % 4))
      const { partners, rivals } = tally(matches)
      const pairs = (n * (n - 1)) / 2
      expect(partners.size).toBe(pairs)
      expect(rivals.size).toBe(pairs)
      expect(new Set(partners.values())).toEqual(new Set([1]))
      expect(new Set(rivals.values())).toEqual(new Set([2]))
    },
  )
})

describe("a whole pozo", () => {
  it.each([
    { players: 8, courts: 2 },
    { players: 9, courts: 2, matchesPerPlayer: 8 },
    { players: 12, courts: 3 },
    { players: 16, courts: 4 },
  ])("$players on $courts courts, a full lap: nobody meets a rival a third time", ({ players, ...config }) => {
    for (const algorithm of ALGORITHMS) {
      const { partners, rivals } = tally(play(players, 1, { ...config, algorithm }).matches)
      expect(Math.max(...partners.values())).toBe(1)
      expect(new Set(rivals.values())).toEqual(new Set([2]))
    }
  })

  it("too short for a lap, everyone meets more people instead", () => {
    for (const algorithm of ALGORITHMS) {
      const { partners, met } = tally(play(16, 1, { courts: 4, matchesPerPlayer: 5, algorithm }).matches)
      expect(Math.max(...partners.values())).toBe(1)
      // Out of 120. Round by round it was about 90.
      expect(met.size).toBeGreaterThanOrEqual(100)
    }
  })

  it("half resting: the same four never play together again", () => {
    for (let seed = 1; seed <= 3; seed++) {
      const fours = play(8, seed, { courts: 1 }).matches.map((m) => seatsOf(m).sort().join())
      expect(new Set(fours).size).toBe(fours.length)
    }
  })

  it.each([
    { players: 16, courts: 4, matchesPerPlayer: 8, most: 4 },
    { players: 12, courts: 3, matchesPerPlayer: 11, most: 6 },
    { players: 24, courts: 6, matchesPerPlayer: 7, most: 3 },
  ])("$players on $courts courts: nobody is stuck on one", ({ most, players, ...config }) => {
    expect(mostOnACourt(play(players, 1, config))).toBeLessThanOrEqual(most)
  })

  it("by pairs: nobody is stuck on one court either", () => {
    for (const algorithm of ["balanced", "random"] as PairingAlgorithm[]) {
      for (let seed = 1; seed <= 3; seed++) {
        const pozo = play(16, seed, { courts: 4, matchesPerPlayer: 7, algorithm }, true)
        // It used to be all seven for one of the pairs.
        expect(mostOnACourt(pozo)).toBeLessThanOrEqual(3)
      }
    }
  })

  it("a big one doesn't repeat partners either", () => {
    const { partners } = tally(play(48, 1, { courts: 8 }).matches)
    expect(Math.max(...partners.values())).toBe(1)
  })

  it.each([
    { players: 16, courts: 2, most: 2 },
    { players: 24, courts: 3, most: 2 },
  ])("$players on $courts courts: nobody waits more than $most rounds", ({ players, courts, most }) => {
    const { matches, totalRounds } = play(players, 1, { courts })
    for (const id of ids(players)) {
      let waiting = 0
      for (let r = 0; r < totalRounds; r++) {
        const plays = matches.some((m) => m.round === r && seatsOf(m).includes(id))
        waiting = plays ? 0 : waiting + 1
        expect(waiting).toBeLessThanOrEqual(most)
      }
    }
  })

  // Everyone waits a lot anyway: what matters is not playing always with the same.
  it.each([
    { players: 12, courts: 1, matchesPerPlayer: 5, people: 52 },
    { players: 24, courts: 2, matchesPerPlayer: 6, people: 170 },
  ])("$players on $courts courts: they mix", ({ players, people, ...config }) => {
    expect(tally(play(players, 1, config).matches).met.size).toBeGreaterThanOrEqual(people)
  })

  it("one that started with the old planner ends without repeating partners", () => {
    const pozo = play(16, 1, { courts: 4 })
    const old = circleRounds(ids(16)).slice(0, 5)
    let matches = old.flatMap((round, r) =>
      Array.from({ length: 4 }, (_, c): Match => {
        const [a, b] = [round[2 * c], round[2 * c + 1]]
        return {
          id: `${r}-${c}`,
          round: r,
          court: c + 1,
          teamA: { playerA: a[0], playerB: a[1] },
          teamB: { playerA: b[0], playerB: b[1] },
          gamesA: 6,
          gamesB: 3,
        }
      }),
    )
    for (let r = 5; r < 15; r++) matches = [...matches, ...generateRound({ ...pozo, matches }, r)]
    expect(Math.max(...tally(matches).partners.values())).toBe(1)
  })

  it("two phones with the same results plan the same round", () => {
    const pozo = play(10, 1, { courts: 2 })
    const upTo = { ...pozo, matches: pozo.matches.filter((m) => m.round < 3) }
    expect(generateRound(upTo, 3)).toEqual(generateRound(structuredClone(upTo), 3))
  })
})
