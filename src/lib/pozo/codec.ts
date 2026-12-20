import { hashString } from "./hash"
import type { Match, Pozo } from "./types"

/**
 * How a pozo is stored, as opposed to how the app uses it.
 *
 * Match results live in their own map, `scores.<matchId>`, next to the
 * `matches` array that holds the schedule. Recording a result writes only
 * that one field, so two phones scoring different courts at the same time
 * both keep their result — a whole-document write from either used to
 * replace the other's. On read the map is folded back into `matches`, so
 * the rest of the app never sees it.
 */

export type StoredScore = { gamesA: number; gamesB: number }
export type StoredPozo = Pozo & { scores?: Record<string, StoredScore> }

export function decodePozo(stored: StoredPozo): Pozo {
  const { scores, ...pozo } = stored
  if (!scores) return pozo
  return {
    ...pozo,
    matches: pozo.matches.map((m) => {
      const s = scores[m.id]
      return s ? { ...m, gamesA: s.gamesA, gamesB: s.gamesB } : m
    }),
  }
}

/** Removes a field in an update. Passed in so this module stays free of
 *  the Firestore SDK (and testable without it). */
export type DeleteSentinel = unknown

function sameValue(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

function scheduleOf(m: Match) {
  return [m.id, m.round, m.court, m.teamA.playerA, m.teamA.playerB, m.teamB.playerA, m.teamB.playerB]
}

function scheduleChanged(prev: Pozo, next: Pozo): boolean {
  return (
    prev.matches.length !== next.matches.length ||
    next.matches.some((m, i) => !sameValue(scheduleOf(m), scheduleOf(prev.matches[i])))
  )
}

/**
 * `next` with a new schedule id, chained to `prev`'s, when its schedule
 * differs from `prev`. Every write that changes `matches` must go through
 * this, or the rules refuse it. The id is derived from the schedule, so
 * two phones that planned the same round from the same base write the
 * same id. The second write is still refused (its round clock differs),
 * but the client sees its round is the stored one and stays quiet.
 */
export function stampSchedule(prev: Pozo, next: Pozo): Pozo {
  if (!scheduleChanged(prev, next)) return next
  const schedulePrev = prev.scheduleId ?? null
  const scheduleId = hashString(`${schedulePrev ?? ""}|${JSON.stringify(next.matches.map(scheduleOf))}`)
  return { ...next, scheduleId, schedulePrev }
}

/**
 * The smallest update that turns `prev` into `next`, as Firestore field
 * paths: changed top-level fields, `matches` only when the schedule itself
 * changed (a new round, a player merged), and one `scores.<id>` per result
 * that changed. Returns null when nothing changed.
 */
export function pozoUpdate(
  prev: Pozo,
  next: Pozo,
  deleteField: DeleteSentinel,
): Record<string, unknown> | null {
  const update: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof Pozo>
  for (const key of keys) {
    if (key === "matches" || key === "id") continue
    const before = prev[key]
    const after = next[key]
    if (sameValue(before, after)) continue
    update[key] = after === undefined ? deleteField : after
  }

  const prevById = new Map(prev.matches.map((m) => [m.id, m]))
  if (scheduleChanged(prev, next)) update.matches = next.matches

  for (const m of next.matches) {
    const before = prevById.get(m.id)
    if (before && before.gamesA === m.gamesA && before.gamesB === m.gamesB) continue
    if (m.gamesA === null || m.gamesB === null) {
      if (before && before.gamesA !== null && before.gamesB !== null) {
        update[`scores.${m.id}`] = deleteField
      }
      continue
    }
    update[`scores.${m.id}`] = { gamesA: m.gamesA, gamesB: m.gamesB }
  }

  return Object.keys(update).length > 0 ? update : null
}

/**
 * Applies an update built by `pozoUpdate` to a decoded pozo: what the
 * document looks like once that write lands. Used to lay this phone's
 * unacknowledged writes over a snapshot that may predate them.
 */
export function applyUpdate(
  pozo: Pozo,
  update: Record<string, unknown>,
  deleteField: DeleteSentinel,
): Pozo {
  let next: Pozo = { ...pozo }
  const scores: [string, unknown][] = []
  for (const [path, value] of Object.entries(update)) {
    if (path.startsWith("scores.")) {
      scores.push([path.slice("scores.".length), value])
    } else if (path === "matches") {
      // The written array carries the writer's copy of every result, but
      // results are read from `scores`: keep the ones already shown.
      const current = new Map(pozo.matches.map((m) => [m.id, m]))
      next = {
        ...next,
        matches: (value as Match[]).map((m) => {
          const c = current.get(m.id)
          return c ? { ...m, gamesA: c.gamesA, gamesB: c.gamesB } : m
        }),
      }
    } else if (value === deleteField) {
      next = { ...next, [path]: undefined }
    } else {
      next = { ...next, [path]: value }
    }
  }
  if (scores.length > 0) {
    const byId = new Map(scores)
    next = {
      ...next,
      matches: next.matches.map((m) => {
        if (!byId.has(m.id)) return m
        const s = byId.get(m.id)
        return s === deleteField || !s
          ? { ...m, gamesA: null, gamesB: null }
          : { ...m, ...(s as StoredScore) }
      }),
    }
  }
  return next
}

function samePair(a: { playerA: string; playerB: string }, b: { playerA: string; playerB: string }) {
  return (
    (a.playerA === b.playerA && a.playerB === b.playerB) ||
    (a.playerA === b.playerB && a.playerB === b.playerA)
  )
}

/**
 * After this phone's round was refused because another phone advanced
 * first: the results entered in the refused round sit in `scores` under
 * match ids the stored schedule doesn't have. Each one moves to the stored
 * round's match with the same two pairs (sides flipped if needed) when
 * that match has no result yet; the rest can't be placed. Either way the
 * orphan entry is removed.
 */
export function rescueOrphanScores(
  stored: StoredPozo,
  refused: Match[],
  deleteField: DeleteSentinel,
): { update: Record<string, unknown>; recovered: number; lost: number; differing: number } {
  const scores = stored.scores ?? {}
  const current = decodePozo(stored).matches
  const byId = new Map(current.map((m) => [m.id, m]))
  const update: Record<string, unknown> = {}
  let recovered = 0
  let lost = 0
  let differing = 0
  for (const orphan of refused) {
    const same = byId.get(orphan.id)
    if (same && samePair(same.teamA, orphan.teamA) && samePair(same.teamB, orphan.teamB)) continue
    const s = scores[orphan.id]
    if (!s || same) continue
    update[`scores.${orphan.id}`] = deleteField
    const target = current.find(
      (m) =>
        m.round === orphan.round &&
        ((samePair(m.teamA, orphan.teamA) && samePair(m.teamB, orphan.teamB)) ||
          (samePair(m.teamA, orphan.teamB) && samePair(m.teamB, orphan.teamA))),
    )
    if (!target) {
      lost++
      continue
    }
    const flipped = samePair(target.teamA, orphan.teamB)
    const moved = flipped
      ? { gamesA: s.gamesB, gamesB: s.gamesA }
      : { gamesA: s.gamesA, gamesB: s.gamesB }
    const taken = target.gamesA !== null || `scores.${target.id}` in update
    if (taken) {
      // Someone already entered this match: the same result is no loss.
      if (target.gamesA === moved.gamesA && target.gamesB === moved.gamesB) recovered++
      else differing++
      continue
    }
    update[`scores.${target.id}`] = moved
    recovered++
  }
  return { update, recovered, lost, differing }
}
