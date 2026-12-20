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

/** `next` with a new schedule id, chained to `prev`'s, when its schedule
 *  differs from `prev`. Every write that changes `matches` must go through
 *  this, or the rules refuse it. */
export function stampSchedule(
  prev: Pozo,
  next: Pozo,
  newId: () => string = () => crypto.randomUUID(),
): Pozo {
  if (!scheduleChanged(prev, next)) return next
  return { ...next, scheduleId: newId(), schedulePrev: prev.scheduleId ?? null }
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
