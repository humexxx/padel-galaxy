import { hashString, seededRandom } from "./hash"

/**
 * Plans every round still to be played at once, and hands back the next one.
 * Drawing a round without looking at the ones after it leaves the last rounds
 * with only repeats to choose from.
 *
 * It's a local search: from a schedule drawn round by round, it swaps players
 * of a round while that improves things. Every cost is an integer and the effort is
 * counted in steps, never in time, so that two phones with the same results
 * reach the same schedule.
 */

export type Four = [string, string, string, string]

export type PlanInput = {
  ids: string[]
  /** Seats per round: four per court in use. */
  slots: number
  /** Rounds to plan, the next one included. */
  rounds: number
  /** The rounds played so far, each match as [a, a, b, b]. */
  played: Four[][]
  allowRepeatPairs: boolean
  /** What the level of these four costs, for the next round only: results
   *  will have changed by the ones after it. */
  levelCost: (a1: string, a2: string, b1: string, b2: string) => number
  random: () => number
}

const PARTNER_AGAIN = 4_000
const PARTNER_AGAIN_ALLOWED = 60
const RIVAL_AGAIN = 60
const MEET_AGAIN = 60
const MEET_AGAIN_NEXT_ROUND = 12
const UNEVEN_MATCHES = 4_000
const REST_AGAIN = 4_000
// With half sitting out, never resting twice means two fixed halves that never
// meet: it's cheaper, but a long wait isn't. With even more, waiting can't be
// avoided, and making it shorter would split them into groups that don't mix.
const REST_AGAIN_HALF = 200
const REST_AGAIN_MOST = 30

const STEPS_PER_SEAT = 900
const MIN_STEPS = 40_000
const MAX_STEPS = 80_000
const MEMORY = 400
const STEPS_PER_MATCH = 150

/** Pairs among `count` meetings: each repeat costs more than the last. */
const again = (count: number) => (count * (count - 1)) / 2

function searchSchedule(input: PlanInput): Four[][] {
  const { ids, slots, rounds, played, allowRepeatPairs, levelCost, random } = input
  const n = ids.length
  if (slots < 4 || rounds < 1) return []
  const index = new Map(ids.map((id, i) => [id, i]))
  const below = (max: number) => Math.floor(random() * max)

  const partners = new Int32Array(n * n)
  const rivals = new Int32Array(n * n)
  const matchesBefore = new Int32Array(n)
  const restRunBefore = new Int32Array(n)
  // Which court each player is on, round by round; -1 resting. Row 0 is the
  // last round played.
  const courtOf = new Int32Array((rounds + 2) * n).fill(-1)

  const count = (table: Int32Array, i: number, j: number, by: number) => {
    table[i * n + j] += by
    table[j * n + i] += by
  }
  played.forEach((round, r) => {
    const on = new Set<number>()
    round.forEach((four, court) => {
      const seats = four.map((id) => index.get(id))
      const pairUp = (x: number, y: number, table: Int32Array) => {
        const [i, j] = [seats[x], seats[y]]
        if (i !== undefined && j !== undefined && i !== j) count(table, i, j, 1)
      }
      pairUp(0, 1, partners)
      pairUp(2, 3, partners)
      for (const [x, y] of [[0, 2], [0, 3], [1, 2], [1, 3]]) pairUp(x, y, rivals)
      for (const i of seats) {
        if (i === undefined) continue
        on.add(i)
        matchesBefore[i]++
        if (r === played.length - 1) courtOf[i] = court
      }
    })
    for (let i = 0; i < n; i++) restRunBefore[i] = on.has(i) ? 0 : restRunBefore[i] + 1
  })

  const partnerAgain = allowRepeatPairs ? PARTNER_AGAIN_ALLOWED : PARTNER_AGAIN
  const pairCost = (i: number, j: number) => {
    const p = partners[i * n + j]
    const o = rivals[i * n + j]
    return again(p) * partnerAgain + again(o) * RIVAL_AGAIN + again(p + o) * MEET_AGAIN
  }
  const waitCost = (run: number) => {
    if (n < slots * 2) return run * run * REST_AGAIN
    return n <= slots * 2.5 ? run * run * run * REST_AGAIN_HALF : run * run * REST_AGAIN_MOST
  }
  /** Even matches after every round, not only at the end: a pozo can be cut short. */
  const restCost = (i: number) => {
    let cost = 0
    let matches = matchesBefore[i]
    let run = restRunBefore[i]
    for (let r = 0; r < rounds; r++) {
      if (courtOf[(r + 1) * n + i] < 0) {
        cost += waitCost(run)
        run++
      } else {
        run = 0
        matches++
      }
      cost += matches * matches * UNEVEN_MATCHES
    }
    return cost
  }

  const seats = firstDraft(input, { index, partners, rivals, matchesBefore, restRunBefore })
  seats.forEach((row, r) =>
    row.forEach((i, at) => {
      if (at < slots) courtOf[(r + 1) * n + i] = at >> 2
    }),
  )

  /** Puts a match in the count (+1) or takes it out (-1), and says what it
   *  costs on top of everything else that's in. */
  const matchCost = (r: number, court: number, by: 1 | -1) => {
    const row = seats[r]
    const at = court * 4
    const [a, b, c, d] = [row[at], row[at + 1], row[at + 2], row[at + 3]]
    let cost = 0
    const change = (table: Int32Array, i: number, j: number) => {
      const before = pairCost(i, j)
      count(table, i, j, by)
      cost += (pairCost(i, j) - before) * by
      for (const next of [r, r + 2]) {
        const there = courtOf[next * n + i]
        if (there >= 0 && there === courtOf[next * n + j]) cost += MEET_AGAIN_NEXT_ROUND
      }
    }
    change(partners, a, b)
    change(partners, c, d)
    change(rivals, a, c)
    change(rivals, a, d)
    change(rivals, b, c)
    change(rivals, b, d)
    if (r === 0) cost += levelCost(ids[a], ids[b], ids[c], ids[d])
    return cost
  }

  // Costs are kept relative to the starting schedule: only changes matter.
  for (let r = 0; r < rounds; r++) for (let c = 0; c < slots / 4; c++) matchCost(r, c, 1)
  let cost = 0
  let bestCost = 0
  let best = seats.map((row) => row.slice(0, slots))
  const steps = Math.min(MAX_STEPS, Math.max(MIN_STEPS, STEPS_PER_SEAT * slots * rounds))
  const memory = new Float64Array(MEMORY)
  const start = MEET_AGAIN * 2
  memory.fill(start)

  /** Swaps two seats of a round, and says how much its matches cost more. */
  const swap = (r: number, x: number, y: number) => {
    const row = seats[r]
    const [i, j] = [row[x], row[y]]
    const cx = x >> 2
    const cy = y < slots ? y >> 2 : -1
    const other = cy >= 0 && cy !== cx
    let more = -matchCost(r, cx, -1)
    if (other) more -= matchCost(r, cy, -1)
    row[x] = j
    row[y] = i
    courtOf[(r + 1) * n + j] = cx
    courtOf[(r + 1) * n + i] = cy
    more += matchCost(r, cx, 1)
    if (other) more += matchCost(r, cy, 1)
    return more
  }

  for (let step = 0; step < steps; step++) {
    const r = below(rounds)
    const x = below(slots)
    const y = below(n)
    if (x === y || (y < slots && x >> 1 === y >> 1)) continue
    const [i, j] = [seats[r][x], seats[r][y]]
    const rests = y >= slots
    // Half of the time two whole pairs trade places: once everyone has nearly
    // run out of partners, any other change repeats one.
    const pairs = !rests && x >> 2 !== y >> 2 && step % 2 === 0
    // Whoever gives up a match takes one back in another round. On its own,
    // the first half leaves the matches uneven and would never be accepted.
    let back = -1
    if (rests) {
      const from = below(rounds)
      for (let k = 0; k < rounds && back < 0; k++) {
        const q = (from + k) % rounds
        if (q !== r && courtOf[(q + 1) * n + i] < 0 && courtOf[(q + 1) * n + j] >= 0) back = q
      }
    }
    let more = rests ? -restCost(i) - restCost(j) : 0
    more += swap(r, x, y)
    if (pairs) more += swap(r, x ^ 1, y ^ 1)
    const backX = back < 0 ? -1 : seats[back].indexOf(j)
    const backY = back < 0 ? -1 : seats[back].indexOf(i)
    if (back >= 0) more += swap(back, backX, backY)
    if (rests) more += restCost(i) + restCost(j)

    // Late acceptance: as good as now, or as things were a while ago. That
    // lets it get worse to get out of a dead end, without needing `Math.exp`,
    // which may differ in the last digit between browsers.
    const next = cost + more
    const slot = step % MEMORY
    if (next <= cost || next <= memory[slot]) {
      cost = next
      if (cost < bestCost) {
        bestCost = cost
        best = seats.map((row) => row.slice(0, slots))
      }
    } else {
      if (back >= 0) swap(back, backX, backY)
      if (pairs) swap(r, x ^ 1, y ^ 1)
      swap(r, x, y)
    }
    if (cost < memory[slot]) memory[slot] = cost
  }

  return best.map((row) =>
    Array.from({ length: slots / 4 }, (_, court) => {
      const [a, b, c, d] = row.slice(court * 4, court * 4 + 4)
      return [ids[a], ids[b], ids[c], ids[d]]
    }),
  )
}

type Counts = {
  index: Map<string, number>
  partners: Int32Array
  rivals: Int32Array
  matchesBefore: Int32Array
  restRunBefore: Int32Array
}

const PAIRING_TRIES = 2_000

/**
 * Where the search starts: each round drawn on its own, without repeating
 * partners as long as there's a way. In a big pozo the search doesn't have the
 * steps to get rid of the ones a random start would have.
 */
function firstDraft({ ids, slots, rounds, played, random }: PlanInput, counts: Counts): Int32Array[] {
  const n = ids.length
  const together = counts.partners.slice()
  const against = counts.rivals.slice()
  const matches = counts.matchesBefore.slice()
  const runs = counts.restRunBefore.slice()
  const add = (table: Int32Array, i: number, j: number) => {
    table[i * n + j]++
    table[j * n + i]++
  }
  const lap = n === slots ? circleLeft(ids, played) : []

  /** Partners for these players, none again. Null if it doesn't find a way. */
  const pairUp = (pool: number[]): [number, number][] | null => {
    let tries = 0
    const pairs: [number, number][] = []
    const next = (left: number[]): boolean => {
      if (left.length === 0) return true
      if (++tries > PAIRING_TRIES) return false
      const [i, ...others] = left
      const fresh = others
        .filter((j) => together[i * n + j] === 0)
        .sort((a, b) => against[i * n + a] - against[i * n + b])
      for (const j of fresh) {
        pairs.push([i, j])
        if (next(others.filter((k) => k !== j))) return true
        pairs.pop()
      }
      return false
    }
    return next(pool) ? pairs : null
  }
  const pairUpAnyway = (pool: number[]): [number, number][] => {
    const left = [...pool]
    const pairs: [number, number][] = []
    while (left.length > 0) {
      const i = left.shift()!
      const j = left.reduce((best, k) => (together[i * n + k] < together[i * n + best] ? k : best))
      left.splice(left.indexOf(j), 1)
      pairs.push([i, j])
    }
    return pairs
  }

  return Array.from({ length: rounds }, (_, r) => {
    const draw = ids.map((_, i) => ({ i, key: random() }))
    draw.sort((a, b) => matches[a.i] - matches[b.i] || runs[b.i] - runs[a.i] || a.key - b.key)
    const pool = draw
      .slice(0, slots)
      .sort((a, b) => a.key - b.key)
      .map(({ i }) => i)
    const left: [number, number][] =
      lap[r]?.map(([a, b]) => [counts.index.get(a)!, counts.index.get(b)!]) ??
      pairUp(pool) ??
      pairUpAnyway(pool)
    const row: number[] = []
    while (left.length > 0) {
      const [a, b] = left.shift()!
      const met = ([c, d]: [number, number]) =>
        against[a * n + c] + against[a * n + d] + against[b * n + c] + against[b * n + d]
      const [c, d] = left.reduce((best, pair) => (met(pair) < met(best) ? pair : best))
      left.splice(
        left.findIndex((pair) => pair[0] === c),
        1,
      )
      row.push(a, b, c, d)
      add(together, a, b)
      add(together, c, d)
      for (const i of [a, b]) for (const j of [c, d]) add(against, i, j)
    }
    for (const { i } of draw.slice(slots)) {
      row.push(i)
      runs[i]++
    }
    for (const i of row.slice(0, slots)) {
      matches[i]++
      runs[i] = 0
    }
    return Int32Array.from(row)
  })
}

/**
 * Round-robin of partners (circle method) over an even number of `ids`: every
 * two of them are together in exactly one of the N-1 rounds.
 */
export function circleRounds(ids: string[]): [string, string][][] {
  const n = ids.length
  if (n < 2 || n % 2 !== 0) return []
  const [fixed, ...rotating] = ids
  const m = rotating.length
  return Array.from({ length: m }, (_, r) => [
    [fixed, rotating[r]],
    ...Array.from({ length: n / 2 - 1 }, (_, k): [string, string] => [
      rotating[(r + k + 1) % m],
      rotating[(r - k - 1 + m) % m],
    ]),
  ])
}

/** What's left of the round-robin that pozos from before this planner were
 *  drawn from: finishing it is the only way of not repeating partners. */
function circleLeft(ids: string[], played: Four[][]): [string, string][][] {
  const keyOf = (pairs: [string, string][]) =>
    pairs
      .map(([a, b]) => pairOf(a, b))
      .sort()
      .join("~")
  const left = new Map(circleRounds(ids).map((round) => [keyOf(round), round]))
  const inLap = played.length % (ids.length - 1)
  if (inLap === 0) return []
  for (const round of played.slice(-inLap)) {
    if (!left.delete(keyOf(round.flatMap(([a, b, c, d]): [string, string][] => [[a, b], [c, d]])))) return []
  }
  return [...left.values()]
}

/**
 * Whist tournaments: over a full lap everyone partners everyone once and faces
 * everyone exactly twice, which no search finds for this many players. Each is
 * the first round, as [a, a, b, b] per court; the others come from adding 1 to
 * every seat. With 4n players -1 is the one who never moves; with 4n + 1 the
 * seat that's missing rests.
 */
const WHIST: Record<number, number[]> = {
  4: [2, -1, 1, 0],
  5: [4, 1, 3, 2],
  8: [5, 0, -1, 1, 3, 4, 2, 6],
  9: [7, 5, 6, 3, 2, 1, 8, 4],
  12: [9, 5, -1, 6, 1, 10, 4, 3, 7, 2, 8, 0],
  13: [8, 1, 2, 12, 10, 6, 11, 3, 5, 4, 7, 9],
  16: [6, 5, 10, 12, -1, 4, 3, 0, 13, 9, 1, 11, 8, 2, 14, 7],
  17: [3, 14, 10, 5, 7, 8, 11, 13, 1, 4, 2, 9, 16, 12, 15, 6],
  20: [5, 6, -1, 2, 12, 4, 13, 17, 9, 14, 3, 16, 11, 1, 15, 18, 7, 0, 8, 10],
  21: [20, 12, 9, 16, 3, 14, 2, 11, 17, 19, 10, 4, 18, 15, 8, 13, 7, 6, 5, 1],
  24: [11, 14, 22, 21, -1, 5, 0, 16, 10, 8, 12, 2, 4, 18, 1, 9, 13, 19, 15, 20, 17, 6, 3, 7],
  25: [1, 8, 7, 16, 14, 18, 21, 10, 24, 9, 22, 19, 3, 20, 23, 4, 11, 13, 2, 15, 6, 5, 12, 17],
  28: [14, 24, 10, 21, 13, 17, 22, 3, 4, 9, 25, 16, 23, 8, 12, 6, 1, 15, -1, 0, 19, 20, 11, 18, 2, 26, 7, 5],
  29: [11, 17, 16, 28, 3, 7, 22, 20, 27, 26, 4, 24, 19, 14, 18, 10, 23, 9, 12, 1, 21, 8, 13, 6, 5, 2, 15, 25],
  32: [22, 26, 16, 10, 3, 6, 7, 29, 1, 24, 21, 23, 0, 18, 4, 11, 2, 13, 20, 8, 9, -1, 25, 30, 15, 14, 28, 12, 19, 5, 17, 27],
}

/** Rounds it takes for everyone to partner everyone. */
const lapOf = (players: number) => (players % 4 === 0 ? players - 1 : players)

/** With 9 the seats don't add up as numbers but as two digits in base 3. */
function shift(seat: number, by: number, size: number): number {
  if (seat < 0) return seat
  if (size !== 9) return (seat + by) % size
  return ((Math.floor(seat / 3) + Math.floor(by / 3)) % 3) * 3 + ((seat + by) % 3)
}

export function whistRounds(ids: string[]): Four[][] {
  const first = WHIST[ids.length]
  if (!first) return []
  const size = lapOf(ids.length)
  const at = (seat: number) => ids[seat < 0 ? size : seat]
  return Array.from({ length: size }, (_, r) =>
    Array.from({ length: first.length / 4 }, (_, court) => {
      const [a, b, c, d] = first.slice(court * 4, court * 4 + 4).map((seat) => at(shift(seat, r, size)))
      return [a, b, c, d]
    }),
  )
}

const pairOf = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)
const roundKey = (round: Four[]) =>
  round
    .map(([a, b, c, d]) => [pairOf(a, b), pairOf(c, d)].sort().join("~"))
    .sort()
    .join("/")

/** What's left of the current lap of a whist tournament, if every round of it
 *  so far came from it. */
function whistLeft(input: PlanInput, drawSeed: string): Four[][] | null {
  const { ids, slots, rounds, played, random } = input
  if (slots !== ids.length - (ids.length % 4)) return null
  const lap = lapOf(ids.length)
  const inLap = played.length % lap
  // The draw of who sits where can't depend on the results, or each round
  // would come from a different tournament. By place in the list and not by
  // id, so that it survives merging two players. Each lap has its own, to not
  // bring back the same fours.
  const draw = seededRandom(hashString(`${drawSeed}|${(played.length - inLap) / lap}`))
  const seats = ids.map((id) => ({ id, key: draw() })).sort((a, b) => a.key - b.key)
  const all = whistRounds(seats.map(({ id }) => id))
  if (all.length === 0) return null
  const left = new Map(all.map((round) => [roundKey(round), round]))
  for (const round of played.slice(played.length - inLap)) {
    if (!left.delete(roundKey(round))) return null
  }
  const last = new Set(played.at(-1)?.flatMap((f) => meetings(f)))
  const cost = (round: Four[]) =>
    round.reduce((sum, f) => {
      const next = meetings(f).filter((pair) => last.has(pair)).length
      return sum + input.levelCost(...f) + next * MEET_AGAIN_NEXT_ROUND
    }, 0)
  return [...left.values()]
    .map((round) => ({ round, cost: cost(round), key: random() }))
    .sort((a, b) => a.cost - b.cost || a.key - b.key)
    .slice(0, rounds)
    .map(({ round }) => round)
}

const meetings = ([a, b, c, d]: Four) =>
  [[a, b], [c, d], [a, c], [a, d], [b, c], [b, d]].map(([x, y]) => pairOf(x, y))

/** How much a schedule repeats partners and rivals, on top of what's played. */
function repeats(played: Four[][], next: Four[][], allowRepeatPairs: boolean): number {
  const partners = new Map<string, number>()
  const met = new Map<string, number>()
  const add = (table: Map<string, number>, key: string) => table.set(key, (table.get(key) ?? 0) + 1)
  for (const f of [...played, ...next].flat()) {
    const [ab, cd] = meetings(f)
    add(partners, ab)
    add(partners, cd)
    for (const pair of meetings(f)) add(met, pair)
  }
  let cost = 0
  for (const [pair, times] of met) {
    const together = partners.get(pair) ?? 0
    cost +=
      again(together) * (allowRepeatPairs ? PARTNER_AGAIN_ALLOWED : PARTNER_AGAIN) +
      again(times - together) * RIVAL_AGAIN +
      again(times) * MEET_AGAIN
  }
  return cost
}

/** The rounds to come, the next one first. Only that one is for real: the
 *  others are planned again once its results are in. */
export function planRounds(input: PlanInput, drawSeed: string): Four[][] {
  const { ids, slots, rounds, played, allowRepeatPairs } = input
  if (slots < 4 || rounds < 1) return []
  const whist = whistLeft(input, drawSeed)
  // A full lap can't be beaten, and one under way was already chosen in the
  // first round. In a pozo too short for one a search can do better: everyone
  // meets more people.
  const lap = lapOf(ids.length)
  if (whist && (played.length % lap > 0 || rounds >= lap)) return whist
  const searched = searchSchedule(input)
  const cost = (schedule: Four[][]) => repeats(played, schedule, allowRepeatPairs)
  return whist && cost(whist) <= cost(searched) ? whist : searched
}

/** To the fourth power: what matters is that nobody is stuck on one court,
 *  more than the average. */
const oneMore = (times: number) => 4 * times * times * times + 6 * times * times + 4 * times + 1

/**
 * Which match of the next round goes on each court, so that everyone gets to
 * play on all of them. The rounds after it are dealt out too, since what's
 * fair now depends on where people can still go. `times` counts each one's
 * matches per court so far.
 */
export function dealCourts(rounds: string[][][], times: Map<string, number[]>, random: () => number): string[][] {
  const below = (max: number) => Math.floor(random() * max)
  const deal = rounds.map((round) => {
    const row = [...round]
    for (let i = row.length - 1; i > 0; i--) {
      const j = below(i + 1)
      ;[row[i], row[j]] = [row[j], row[i]]
    }
    return row
  })
  const courts = Math.max(...deal.map((row) => row.length))
  if (courts < 2) return deal[0]
  const total = new Map<string, number[]>()
  const of = (id: string) => {
    if (!total.has(id)) total.set(id, Array.from({ length: courts }, (_, c) => times.get(id)?.[c] ?? 0))
    return total.get(id)!
  }
  deal.forEach((row) => row.forEach((match, c) => match.forEach((id) => of(id)[c]++)))

  const memory = new Float64Array(100).fill(100)
  let cost = 0
  let bestCost = 0
  let best = [...deal[0]]
  for (let step = 0; step < STEPS_PER_MATCH * courts * deal.length; step++) {
    const row = deal[below(deal.length)]
    if (row.length < 2) continue
    const a = below(row.length)
    const b = (a + 1 + below(row.length - 1)) % row.length
    const move = (match: string[], from: number, to: number) =>
      match.reduce((sum, id) => sum + oneMore(of(id)[to]) - oneMore(of(id)[from] - 1), 0)
    const next = cost + move(row[a], a, b) + move(row[b], b, a)
    const slot = step % memory.length
    if (next <= cost || next <= memory[slot]) {
      for (const id of row[a]) {
        of(id)[a]--
        of(id)[b]++
      }
      for (const id of row[b]) {
        of(id)[b]--
        of(id)[a]++
      }
      ;[row[a], row[b]] = [row[b], row[a]]
      cost = next
      if (cost < bestCost) {
        bestCost = cost
        best = [...deal[0]]
      }
    }
    if (cost < memory[slot]) memory[slot] = cost
  }
  return best
}
