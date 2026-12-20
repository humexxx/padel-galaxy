import { finalRoundIndex, teamsOf } from "./format"
import type { Match, Player, PlayerStanding, Pozo } from "./types"

const WIN_POINTS = 3
const TIE_POINTS = 1

// Ties go alphabetically, compared without accents or case and then by
// player id — plain string comparison, not the device's collation, so the
// table and the final round it seeds come out the same on every phone.
function nameKey(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

function byName(a: PlayerStanding, b: PlayerStanding): number {
  const ka = nameKey(a.player.name)
  const kb = nameKey(b.player.name)
  if (ka !== kb) return ka < kb ? -1 : 1
  return a.player.id < b.player.id ? -1 : a.player.id > b.player.id ? 1 : 0
}

export type StandingsSort = "games" | "matchesWon" | "points"

export const STANDINGS_SORT_LABELS: Record<StandingsSort, string> = {
  games: "Por games ganados",
  matchesWon: "Por partidos ganados",
  points: "Por puntos",
}

export function computeStandings(players: Player[], matches: Match[]): PlayerStanding[] {
  const standings = new Map<string, PlayerStanding>()
  for (const p of players) {
    standings.set(p.id, {
      player: p,
      matchesPlayed: 0,
      matchesWon: 0,
      matchesTied: 0,
      matchesLost: 0,
      gamesWon: 0,
      gamesLost: 0,
      gamesDiff: 0,
      points: 0,
    })
  }

  for (const match of matches) {
    if (match.gamesA === null || match.gamesB === null) continue
    const teamAIds = [match.teamA.playerA, match.teamA.playerB]
    const teamBIds = [match.teamB.playerA, match.teamB.playerB]
    const ga = match.gamesA
    const gb = match.gamesB
    const aWon = ga > gb
    const tied = ga === gb

    for (const id of teamAIds) {
      const s = standings.get(id)
      if (!s) continue
      s.matchesPlayed += 1
      s.gamesWon += ga
      s.gamesLost += gb
      s.gamesDiff += ga - gb
      if (aWon) {
        s.matchesWon += 1
        s.points += WIN_POINTS
      } else if (tied) {
        s.matchesTied += 1
        s.points += TIE_POINTS
      } else {
        s.matchesLost += 1
      }
    }
    for (const id of teamBIds) {
      const s = standings.get(id)
      if (!s) continue
      s.matchesPlayed += 1
      s.gamesWon += gb
      s.gamesLost += ga
      s.gamesDiff += gb - ga
      if (!aWon && !tied) {
        s.matchesWon += 1
        s.points += WIN_POINTS
      } else if (tied) {
        s.matchesTied += 1
        s.points += TIE_POINTS
      } else {
        s.matchesLost += 1
      }
    }
  }

  return [...standings.values()]
}

/**
 * The rows a pozo is ranked by: one per player in an americano, one per
 * fixed pair in a pozo by pairs. Partners always share a result, so a
 * pair's row carries `playerA`'s numbers with the partner attached — and
 * head-to-head still works, since `playerA` stands in for the pair.
 */
export function computePozoStandings(
  pozo: Pick<Pozo, "players" | "matches" | "config" | "teams">,
): PlayerStanding[] {
  const standings = computeStandings(pozo.players, pozo.matches)
  const teams = teamsOf(pozo)
  if (!teams) return standings
  const byId = new Map(standings.map((s) => [s.player.id, s]))
  const playerById = new Map(pozo.players.map((p) => [p.id, p]))
  return teams.flatMap((t) => {
    const row = byId.get(t.playerA)
    const partner = playerById.get(t.playerB)
    return row && partner ? [{ ...row, partner }] : []
  })
}

/**
 * Who the final round decided, best first, as standing-row ids. Only a pozo
 * by pairs has a real final — 1° vs 2° for the title, 3° vs 4° for third —
 * and only once every final match has a score; a tie keeps the seeding
 * (the higher seed is always `teamA`). Empty otherwise, and the table's
 * own sort stands.
 */
export function finalRoundOrder(
  pozo: Pick<Pozo, "config" | "teams" | "matches" | "totalRounds">,
): string[] {
  const round = finalRoundIndex(pozo)
  if (round === null || !teamsOf(pozo)) return []
  const finals = pozo.matches
    .filter((m) => m.round === round)
    .sort((a, b) => a.court - b.court)
  if (finals.length === 0 || finals.some((m) => m.gamesA === null || m.gamesB === null)) {
    return []
  }
  return finals.flatMap((m) =>
    m.gamesB! > m.gamesA!
      ? [m.teamB.playerA, m.teamA.playerA]
      : [m.teamA.playerA, m.teamB.playerA],
  )
}

/** The table's sort, with whatever a final decided placed on top. */
export function rankStandings(
  standings: PlayerStanding[],
  sort: StandingsSort,
  matches: Match[],
  decided: string[] = [],
): PlayerStanding[] {
  const sorted = sortStandings(standings, sort, matches)
  if (decided.length === 0) return sorted
  const byId = new Map(sorted.map((s) => [s.player.id, s]))
  const top = decided.flatMap((id) => byId.get(id) ?? [])
  const placed = new Set(decided)
  return [...top, ...sorted.filter((s) => !placed.has(s.player.id))]
}

/**
 * Sum of head-to-head deltas for `playerId` versus everyone in `others`.
 * +1 each time the player's team beats a team that contained someone in `others`.
 * -1 for the reverse. 0 on ties. Counts every "in-set opponent" separately
 * (so a match against 2 in-set opponents at once counts double).
 */
export function headToHeadScore(
  matches: Match[],
  playerId: string,
  others: Set<string>,
): number {
  let score = 0
  for (const m of matches) {
    if (m.gamesA === null || m.gamesB === null) continue
    const aIds = [m.teamA.playerA, m.teamA.playerB]
    const bIds = [m.teamB.playerA, m.teamB.playerB]
    const onA = aIds.includes(playerId)
    const onB = bIds.includes(playerId)
    if (!onA && !onB) continue

    const opponents = onA ? bIds : aIds
    const opponentsInSet = opponents.filter((id) => others.has(id))
    if (opponentsInSet.length === 0) continue

    const myTeamWon = onA ? m.gamesA > m.gamesB : m.gamesB > m.gamesA
    const tied = m.gamesA === m.gamesB
    if (myTeamWon) score += opponentsInSet.length
    else if (!tied) score -= opponentsInSet.length
  }
  return score
}

function sortByGames(a: PlayerStanding, b: PlayerStanding): number {
  if (b.gamesWon !== a.gamesWon) return b.gamesWon - a.gamesWon
  return byName(a, b)
}

/**
 * Football-style standings parametrized by primary key.
 *   1) primary metric (matchesWon OR points)
 *   2) games difference (DIF)
 *   3) head-to-head among players still tied
 *   4) name (alphabetical, stable)
 */
function sortByFootballStyle(
  standings: PlayerStanding[],
  matches: Match[],
  primary: "matchesWon" | "points",
): PlayerStanding[] {
  const initial = [...standings].sort((a, b) => {
    if (b[primary] !== a[primary]) return b[primary] - a[primary]
    if (b.gamesDiff !== a.gamesDiff) return b.gamesDiff - a.gamesDiff
    return byName(a, b)
  })

  // Group players tied on (primary, gamesDiff) — only there can H2H change order.
  const groups: PlayerStanding[][] = []
  for (const s of initial) {
    const last = groups[groups.length - 1]
    if (
      last &&
      last[0][primary] === s[primary] &&
      last[0].gamesDiff === s.gamesDiff
    ) {
      last.push(s)
    } else {
      groups.push([s])
    }
  }

  for (const group of groups) {
    if (group.length <= 1) continue
    const groupIds = new Set(group.map((s) => s.player.id))
    const h2h = new Map<string, number>()
    for (const s of group) {
      h2h.set(s.player.id, headToHeadScore(matches, s.player.id, groupIds))
    }
    group.sort((a, b) => {
      const ha = h2h.get(a.player.id) ?? 0
      const hb = h2h.get(b.player.id) ?? 0
      if (hb !== ha) return hb - ha
      return byName(a, b)
    })
  }

  return groups.flat()
}

export function sortStandings(
  standings: PlayerStanding[],
  by: StandingsSort,
  matches: Match[] = [],
): PlayerStanding[] {
  if (by === "games") return [...standings].sort(sortByGames)
  if (by === "matchesWon") return sortByFootballStyle(standings, matches, "matchesWon")
  return sortByFootballStyle(standings, matches, "points")
}
