import { finalRoundIndex, teamsOf } from "./format"
import { hashString, seededRandom } from "./hash"
import { dealCourts, planRounds, type Four } from "./planner"
import { computePozoStandings, sortStandings } from "./standings"
import type { Match, Pair, PairingAlgorithm, Player, Pozo } from "./types"

const OPPONENT_REPEAT_PENALTY = 10
const SKILL_GAP_WEIGHT = 1
const FOURSOME_REPEAT_PENALTY = 500
const FORCED_REMATCH_WEIGHT = 25
// Resting twice in a row. When fewer sit out than play there's always a
// way around it, so it's expensive. When half or more sit out, avoiding it
// means strictly alternating two fixed halves that never meet, so it's
// cheap there and mixing wins.
const REST_STREAK_PENALTY = 100
const REST_STREAK_PENALTY_CROWDED = 15

// Caps on the branch-and-bound searches. Past them the best schedule found
// so far is used: with 6+ courts an uncapped search took most of a second
// per round on a laptop, and several on a phone, with the screen frozen
// right after "Siguiente ronda".
const SEARCH_NODE_BUDGET = 4000
const ROUND_NODE_BUDGET = 25_000

type Budget = { nodes: number }

type Combination = {
  teamA: Pair
  teamB: Pair
}

function pairKey(pair: Pair): string {
  return [pair.playerA, pair.playerB].sort().join("|")
}

function matchupKey(a: string, b: string): string {
  return [a, b].sort().join("~")
}

function foursomeKey(ids: string[]): string {
  return [...ids].sort().join("#")
}

type History = {
  partnerCount: Map<string, number>
  opponentCount: Map<string, number>
  foursomeCount: Map<string, number>
  matchesPlayed: Map<string, number>
  wins: Map<string, number>
  gamesDiff: Map<string, number>
  /** Last round each player sat out, or -1 if they've played every round. */
  lastRest: Map<string, number>
  /** How many rounds in a row each player has been sitting out, up to now. */
  restRun: Map<string, number>
  /** Highest round index in the history, -1 before the first round. */
  lastRound: number
}

export function buildHistory(matches: Match[], players: Player[]): History {
  const partnerCount = new Map<string, number>()
  const opponentCount = new Map<string, number>()
  const foursomeCount = new Map<string, number>()
  const matchesPlayed = new Map<string, number>()
  const wins = new Map<string, number>()
  const gamesDiff = new Map<string, number>()

  for (const p of players) {
    matchesPlayed.set(p.id, 0)
    wins.set(p.id, 0)
    gamesDiff.set(p.id, 0)
  }

  for (const match of matches) {
    const teamAIds = [match.teamA.playerA, match.teamA.playerB]
    const teamBIds = [match.teamB.playerA, match.teamB.playerB]
    const fourKey = foursomeKey([...teamAIds, ...teamBIds])
    foursomeCount.set(fourKey, (foursomeCount.get(fourKey) ?? 0) + 1)

    partnerCount.set(pairKey(match.teamA), (partnerCount.get(pairKey(match.teamA)) ?? 0) + 1)
    partnerCount.set(pairKey(match.teamB), (partnerCount.get(pairKey(match.teamB)) ?? 0) + 1)
    for (const a of teamAIds) for (const b of teamBIds) {
      const k = matchupKey(a, b)
      opponentCount.set(k, (opponentCount.get(k) ?? 0) + 1)
    }
    for (const id of [...teamAIds, ...teamBIds]) {
      matchesPlayed.set(id, (matchesPlayed.get(id) ?? 0) + 1)
    }

    if (match.gamesA === null || match.gamesB === null) continue
    const diff = match.gamesA - match.gamesB
    for (const id of teamAIds) {
      gamesDiff.set(id, (gamesDiff.get(id) ?? 0) + diff)
      if (diff > 0) wins.set(id, (wins.get(id) ?? 0) + 1)
    }
    for (const id of teamBIds) {
      gamesDiff.set(id, (gamesDiff.get(id) ?? 0) - diff)
      if (diff < 0) wins.set(id, (wins.get(id) ?? 0) + 1)
    }
  }

  const lastRound = matches.reduce((max, m) => Math.max(max, m.round), -1)
  const playedRounds = new Map<string, Set<number>>()
  for (const m of matches) {
    for (const id of [m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]) {
      const rounds = playedRounds.get(id) ?? new Set<number>()
      rounds.add(m.round)
      playedRounds.set(id, rounds)
    }
  }
  const lastRest = new Map<string, number>()
  const restRun = new Map<string, number>()
  for (const p of players) {
    const rounds = playedRounds.get(p.id)
    let r = lastRound
    while (r >= 0 && rounds?.has(r)) r--
    lastRest.set(p.id, r)
    let run = 0
    while (lastRound - run >= 0 && !rounds?.has(lastRound - run)) run++
    restRun.set(p.id, run)
  }

  return {
    partnerCount,
    opponentCount,
    foursomeCount,
    matchesPlayed,
    wins,
    gamesDiff,
    lastRest,
    restRun,
    lastRound,
  }
}

// Every draw in round planning comes from here. generateRound points it at
// a PRNG seeded from the pozo's state, so two phones planning the same
// round from the same results plan exactly the same one.
let random: () => number = Math.random

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function strengthOf(playerId: string, history: History): number {
  return (history.wins.get(playerId) ?? 0) + (history.gamesDiff.get(playerId) ?? 0) / 6
}

/**
 * Canonical round-robin (circle method) over `ids`, which must be even in
 * number: N-1 rounds of N/2 disjoint pairs, and every two ids meet in
 * exactly one round.
 */
function circleRounds(ids: string[]): [string, string][][] {
  const n = ids.length
  if (n < 2 || n % 2 !== 0) return []
  const fixed = ids[0]
  const rotating = ids.slice(1)
  const rotN = rotating.length
  const rounds: [string, string][][] = []
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [[fixed, rotating[r % rotN]]]
    for (let i = 1; i < n / 2; i++) {
      pairs.push([rotating[(r + i) % rotN], rotating[(r - i + rotN) % rotN]])
    }
    rounds.push(pairs)
  }
  return rounds
}

function pairStrength(p: Pair, history: History): number {
  return strengthOf(p.playerA, history) + strengthOf(p.playerB, history)
}

function matchScore(a: Pair, b: Pair, history: History, algorithm: PairingAlgorithm): number {
  let score = 0
  const aIds = [a.playerA, a.playerB]
  const bIds = [b.playerA, b.playerB]
  score += (history.foursomeCount.get(foursomeKey([...aIds, ...bIds])) ?? 0) * FOURSOME_REPEAT_PENALTY
  for (const ai of aIds) {
    for (const bi of bIds) {
      score += (history.opponentCount.get(matchupKey(ai, bi)) ?? 0) * OPPONENT_REPEAT_PENALTY
    }
  }
  if (algorithm === "balanced") {
    score += Math.abs(pairStrength(a, history) - pairStrength(b, history)) * SKILL_GAP_WEIGHT
  }
  return score
}

/**
 * Group the round's pairs into matches (2 pairs per match) minimizing
 * opponent repeats and, for "balanced", the strength gap between the two
 * sides. The input is shuffled so equal-cost groupings are drawn at random
 * rather than always following sign-up order.
 */
function groupPairsIntoMatches(
  pairs: Pair[],
  history: History,
  algorithm: PairingAlgorithm,
  budget: Budget,
): { combos: Combination[]; score: number } {
  if (pairs.length % 2 !== 0 || pairs.length === 0) return { combos: [], score: 0 }

  let best: Combination[] | null = null
  let bestScore = Infinity
  let nodes = 0

  function backtrack(remaining: Pair[], current: Combination[], currentScore: number) {
    if (currentScore >= bestScore) return
    if (remaining.length === 0) {
      bestScore = currentScore
      best = current.map((c) => ({ ...c }))
      return
    }
    const [first, ...rest] = remaining
    const options = rest
      .map((other) => ({ other, score: matchScore(first, other, history, algorithm) }))
      .sort((x, y) => x.score - y.score)
    for (const { other, score } of options) {
      // Cheapest option first means the first complete grouping is the
      // greedy one, so stopping early still leaves a sensible answer.
      if (best && ++nodes > SEARCH_NODE_BUDGET) return
      budget.nodes++
      current.push({ teamA: first, teamB: other })
      backtrack(
        rest.filter((p) => p !== other),
        current,
        currentScore + score,
      )
      current.pop()
    }
  }

  backtrack(shuffle(pairs), [], 0)
  return { combos: best ?? [], score: bestScore }
}

/**
 * Who plays this round when there are more of them than slots: fewest
 * matches played first, always. Among equals it's a draw, optionally
 * favoring whoever has been sitting out longest; the planners try both
 * and let the round's score decide.
 */
function pickForRound<T>(
  units: T[],
  slots: number,
  history: History,
  idOf: (u: T) => string,
  favorRested: boolean,
): T[] {
  if (units.length <= slots) return [...units]
  const run = (u: T) => history.restRun.get(idOf(u)) ?? 0
  return shuffle(units)
    .sort((a, b) => {
      const playedA = history.matchesPlayed.get(idOf(a)) ?? 0
      const playedB = history.matchesPlayed.get(idOf(b)) ?? 0
      if (playedA !== playedB) return playedA - playedB
      return favorRested ? run(b) - run(a) : 0
    })
    .slice(0, slots)
}

/** Grows with each extra round in a row someone would spend sitting out. */
function restStreakCost<T>(units: T[], playing: T[], history: History, idOf: (u: T) => string): number {
  if (playing.length === units.length) return 0
  const on = new Set(playing.map(idOf))
  const penalty =
    units.length - playing.length < playing.length ? REST_STREAK_PENALTY : REST_STREAK_PENALTY_CROWDED
  let cost = 0
  for (const u of units) {
    const id = idOf(u)
    if (on.has(id)) continue
    const run = history.restRun.get(id) ?? 0
    cost += run * run * penalty
  }
  return cost
}

const BYE = "__descanso__"

function compareKeys(a: number[], b: number[]): number {
  const at = a.findIndex((v, i) => v !== b[i])
  return at < 0 ? 0 : a[at] - b[at]
}

/**
 * A pozo by pairs: the pairs are fixed, so a round is only "who plays
 * whom".
 *
 * When the pairs fill the courts (or fill them with one pair left over)
 * they walk a round-robin, the odd one out facing a phantom "rest" — so
 * nobody gets a rematch until everyone has met, and each pair rests once
 * per lap. The algorithm picks which of the remaining rounds comes next.
 *
 * With more pairs than that, the fairest pairs to play are picked first,
 * trying a few draws among equally-deserving pairs and keeping the one
 * whose matchups avoid rematches best.
 */
type RotationContext = {
  teams: Pair[]
  slots: number
  mode: PairingAlgorithm
  matchesPerTeam: number
  players: Player[]
}

const LOOKAHEAD_MAX_TEAMS = 12

/**
 * More pairs than courts can hold: pick who plays (fairest first, a few
 * draws among equals) and match them up avoiding rematches. With a small
 * field it also plans the following round for each option, because the
 * last rounds are where the trap closes: whoever still owes a match is
 * forced to play, and they may all have met already.
 */
function planTeamsRotation(
  ctx: RotationContext,
  matches: Match[],
  history: History,
  roundsLeft: number,
  depth: number,
  budget: Budget,
): { combos: Combination[]; score: number } {
  const { teams, slots, mode, matchesPerTeam, players } = ctx
  const ids = teams.map((t) => t.playerA)
  const met = (a: string, b: string) => (history.opponentCount.get(matchupKey(a, b)) ?? 0) > 0

  // Lower bound on the rematches a round forces later: a pair that still
  // owes more matches than it has new opponents left will have to repeat.
  function forcedRematches(combos: Combination[]): number {
    const playedNow = new Set<string>()
    const pairedNow = new Set<string>()
    for (const c of combos) {
      playedNow.add(c.teamA.playerA).add(c.teamB.playerA)
      pairedNow.add(matchupKey(c.teamA.playerA, c.teamB.playerA))
    }
    let forced = 0
    for (const a of ids) {
      const owed = matchesPerTeam - (history.matchesPlayed.get(a) ?? 0) - (playedNow.has(a) ? 1 : 0)
      const fresh = ids.filter((b) => b !== a && !met(a, b) && !pairedNow.has(matchupKey(a, b))).length
      forced += Math.max(0, owed - fresh)
    }
    return forced
  }

  let best: Combination[] = []
  let bestScore = Infinity
  const attempts = depth > 0 ? 40 : 12
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (best.length > 0 && budget.nodes > ROUND_NODE_BUDGET) break
    const playing = pickForRound(teams, slots, history, (t) => t.playerA, attempt % 2 === 0)
    const { combos, score } = groupPairsIntoMatches(playing, history, mode, budget)
    // The look-ahead bound is a tie-breaker only: weighed below an actual
    // rematch, or the planner would rather repeat a matchup now to "save"
    // fresh opponents.
    let total =
      score +
      restStreakCost(teams, playing, history, (t) => t.playerA) +
      forcedRematches(combos) * FORCED_REMATCH_WEIGHT
    if (depth > 0 && roundsLeft > 1 && total < bestScore) {
      const round = history.lastRound + 1
      const next = [
        ...matches,
        ...combos.map((c, i) => ({
          id: `lookahead-${i}`,
          round,
          court: i + 1,
          teamA: c.teamA,
          teamB: c.teamB,
          gamesA: null,
          gamesB: null,
        })),
      ]
      total += planTeamsRotation(ctx, next, buildHistory(next, players), roundsLeft - 1, depth - 1, budget).score
    }
    if (total < bestScore) {
      best = combos
      bestScore = total
      if (total === 0) break
    }
  }
  return { combos: best, score: bestScore }
}

function planTeamsRounds(
  teams: Pair[],
  courts: number,
  matchesPerTeam: number,
  players: Player[],
  matches: Match[],
  history: History,
  roundsLeft: number,
  algorithm: PairingAlgorithm,
): Combination[][] {
  const budget: Budget = { nodes: 0 }
  const slots = Math.min(courts * 2, teams.length - (teams.length % 2))
  if (slots < 2) return []
  const mode: PairingAlgorithm = algorithm === "balanced" ? "balanced" : "random"
  const strength = (id: string) => strengthOf(id, history)

  if (teams.length > slots + 1) {
    const ctx: RotationContext = { teams, slots, mode, matchesPerTeam, players }
    const depth = teams.length <= LOOKAHEAD_MAX_TEAMS ? 1 : 0
    return [planTeamsRotation(ctx, matches, history, roundsLeft, depth, budget).combos]
  }

  const byId = new Map(teams.map((t) => [t.playerA, t]))
  const ids = teams.map((t) => t.playerA)
  if (ids.length % 2 !== 0) ids.push(BYE)
  const options: { combos: Combination[]; key: number[] }[] = []
  for (const round of shuffle(circleRounds(ids))) {
    const combos: Combination[] = []
    let used = 0
    let gap = 0
    let restCost = 0
    for (const [a, b] of round) {
      if (a === BYE || b === BYE) {
        const resting = a === BYE ? b : a
        // Never the pair that just rested; otherwise whoever has played most.
        const justRested = history.lastRound >= 0 && history.lastRest.get(resting) === history.lastRound
        restCost = (justRested ? 1000 : 0) - (history.matchesPlayed.get(resting) ?? 0)
        continue
      }
      combos.push({ teamA: byId.get(a)!, teamB: byId.get(b)! })
      used += history.opponentCount.get(matchupKey(a, b)) ?? 0
      gap += Math.abs(strength(a) - strength(b))
    }
    options.push({ combos, key: [used, restCost, mode === "balanced" ? gap : 0] })
  }
  // The next one, and then the ones it will have to be followed by.
  return options
    .sort((a, b) => compareKeys(a.key, b.key))
    .slice(0, roundsLeft)
    .map(({ combos }) => combos)
}

export function computeTotalRounds(
  playerCount: number,
  courts: number,
  matchesPerPlayer: number,
  finalRound = false,
): number {
  if (playerCount < 4 || courts < 1) return 0
  const playersPerRound = Math.min(playerCount, courts * 4)
  if (playersPerRound === 0) return 0
  const totalPlayerSlots = matchesPerPlayer * playerCount
  const rounds = Math.ceil(totalPlayerSlots / playersPerRound)
  return finalRound ? rounds + 1 : rounds
}

/**
 * The final round, seeded from the table as it stands (same "games" order
 * the table opens with). By pairs: 1° vs 2° on court 1, 3° vs 4° on court
 * 2… By players: the top four on court 1 as 1°+4° against 2°+3°, the next
 * four on court 2… Whoever doesn't fit on the courts rests.
 */
function planFinalRound(pozo: Pozo): Combination[] {
  // The order the table opens with (its tie-breaks are device-independent).
  const ranked = sortStandings(computePozoStandings(pozo), "games", pozo.matches)
  const { courts } = pozo.config
  const teams = teamsOf(pozo)
  const combos: Combination[] = []
  if (teams) {
    const byId = new Map(teams.map((t) => [t.playerA, t]))
    const seeds = ranked.flatMap((s) => byId.get(s.player.id) ?? [])
    for (let c = 0; c < courts && 2 * c + 1 < seeds.length; c++) {
      combos.push({ teamA: seeds[2 * c], teamB: seeds[2 * c + 1] })
    }
    return combos
  }
  const ids = ranked.map((s) => s.player.id)
  for (let c = 0; c < courts && 4 * c + 3 < ids.length; c++) {
    const [a, b, d, e] = ids.slice(4 * c, 4 * c + 4)
    combos.push({ teamA: { playerA: a, playerB: e }, teamB: { playerA: b, playerB: d } })
  }
  return combos
}

export function defaultMatchesPerPlayer(playerCount: number, courts: number): number {
  if (playerCount < 4) return 0
  if (playerCount <= courts * 4) return Math.max(1, playerCount - 1)
  return Math.max(1, Math.floor((playerCount - 1) / 2))
}

/**
 * Same idea for a pozo by pairs: every pair meets every other once — also
 * with one pair left over, which just rests one round each.
 */
export function defaultMatchesPerTeam(teamCount: number, courts: number): number {
  if (teamCount < 2) return 0
  if (teamCount <= courts * 2 + 1) return Math.max(1, teamCount - 1)
  return Math.max(1, Math.floor((teamCount - 1) / 2))
}

/** JSON with object keys sorted, so equal values always give equal text
 *  whatever order a document's fields came back in. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`
  }
  return JSON.stringify(value)
}

// Bump whenever planning changes, so phones on different app versions
// never mistake each other's rounds for their own.
const PLANNER_VERSION = 2

/**
 * What a round's plan depends on: the pozo, which round, the schedule it
 * builds on and every result so far. Phones that agree on all of it plan
 * the same round, with the same match ids, so if two of them advance at
 * once their writes are identical and nothing entered on either is lost.
 */
function roundSeed(pozo: Pozo, roundIndex: number): string {
  const results = pozo.matches.map((m) => `${m.id}:${m.gamesA ?? ""}-${m.gamesB ?? ""}`).join(",")
  return [
    PLANNER_VERSION,
    pozo.id,
    roundIndex,
    pozo.scheduleId ?? "",
    pozo.totalRounds,
    pozo.players.map((p) => p.id).join(","),
    stableStringify(pozo.teams ?? null),
    stableStringify(pozo.config),
    results,
  ].join("|")
}

export function generateRound(pozo: Pozo, roundIndex: number): Match[] {
  const seed = roundSeed(pozo, roundIndex)
  random = seededRandom(seed)
  try {
    const tag = hashString(seed).slice(0, 8)
    // The id also covers who plays, so the same id always means the same
    // match — two different plans can never share one.
    return planMatches(pozo, roundIndex).map((c, idx) => ({
      id: `${tag}-r${roundIndex}c${idx + 1}-${hashString(
        `${c.teamA.playerA},${c.teamA.playerB}|${c.teamB.playerA},${c.teamB.playerB}`,
      ).slice(0, 6)}`,
      round: roundIndex,
      court: idx + 1,
      teamA: c.teamA,
      teamB: c.teamB,
      gamesA: null,
      gamesB: null,
    }))
  } finally {
    random = Math.random
  }
}

const fourOf = ({ teamA, teamB }: Combination): Four => [
  teamA.playerA,
  teamA.playerB,
  teamB.playerA,
  teamB.playerB,
]

const matchOf = ([a1, a2, b1, b2]: Four): Combination => ({
  teamA: { playerA: a1, playerB: a2 },
  teamB: { playerA: b1, playerB: b2 },
})

function planMatches(pozo: Pozo, roundIndex: number): Combination[] {
  const final = finalRoundIndex(pozo)
  // Its courts mean something: the title is played on the first one.
  if (roundIndex === final) return planFinalRound(pozo)

  const history = buildHistory(pozo.matches, pozo.players)
  const { courts, algorithm, matchesPerPlayer } = pozo.config
  const teams = teamsOf(pozo)
  const roundsLeft = Math.max(1, (final ?? pozo.totalRounds) - roundIndex)
  const rounds = teams
    ? planTeamsRounds(
        teams,
        courts,
        matchesPerPlayer,
        pozo.players,
        pozo.matches,
        history,
        roundsLeft,
        algorithm,
      ).map((round) => round.map(fourOf))
    : planAmericano(pozo, history, roundsLeft)
  if (rounds.length === 0) return []

  const times = new Map<string, number[]>()
  for (const m of pozo.matches) {
    for (const id of fourOf(m)) {
      const played = times.get(id) ?? Array<number>(courts).fill(0)
      played[m.court - 1]++
      times.set(id, played)
    }
  }
  return dealCourts(rounds, times, random).map((four) => matchOf(four as Four))
}

function planAmericano(pozo: Pozo, history: History, rounds: number): Four[][] {
  const { courts, algorithm, allowRepeatPairs } = pozo.config
  const ids = pozo.players.map((p) => p.id)
  const played: Four[][] = Array.from({ length: history.lastRound + 1 }, () => [])
  for (const m of pozo.matches) played[m.round].push(fourOf(m))
  // In sixths of a win, to keep the costs whole.
  const level = new Map(
    ids.map((id) => [id, (history.wins.get(id) ?? 0) * 6 + (history.gamesDiff.get(id) ?? 0)]),
  )
  const sum = (a: string, b: string) => level.get(a)! + level.get(b)!
  const gap = (a: string, b: string) => Math.abs(level.get(a)! - level.get(b)!)
  return planRounds(
    {
      ids,
      slots: Math.min(courts * 4, ids.length - (ids.length % 4)),
      rounds,
      played,
      allowRepeatPairs,
      levelCost: (a1, a2, b1, b2) => {
        if (algorithm === "random") return 0
        const partners = gap(a1, a2) + gap(b1, b2)
        return Math.abs(sum(a1, a2) - sum(b1, b2)) * 2 + (algorithm === "balanced" ? partners : -partners)
      },
      random,
    },
    pozo.id,
  )
}
