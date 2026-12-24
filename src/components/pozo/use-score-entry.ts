import * as React from "react"

import type { Match } from "@/lib/pozo/types"

export type Side = "A" | "B"
export type Scores = Record<Side, number | null>
export type ScoreCell = { matchId: string; side: Side }

const NONE: Scores = { A: null, B: null }

export function isScored(match: Match): boolean {
  return match.gamesA !== null && match.gamesB !== null
}

/**
 * Which score the pad is typing into, and where it goes after each number:
 * from one team to the other, then on to the next match without a result,
 * so a whole round is one number after another. Correcting a result that
 * was already there ends when both teams have been gone over.
 *
 * Another phone may save the same match halfway through. Only the numbers
 * typed here decide when a result is complete and where to go next, or the
 * rest of them would land on the wrong team or the wrong court.
 */
export function useScoreEntry({
  matches,
  onSubmit,
}: {
  /** The matches on screen, in the order they're drawn. */
  matches: Match[]
  onSubmit: (matchId: string, gamesA: number, gamesB: number) => void
}) {
  const [cell, setCell] = React.useState<(ScoreCell & { correcting: boolean }) | null>(null)
  // What was typed here for each match while it isn't over: usually one team,
  // with the other still missing. A result needs both to be saved.
  const [drafts, setDrafts] = React.useState<Record<string, Scores>>({})

  // The matches whose turn is still to come, as far as the user knows. If the
  // pad closes with any left, another phone cut the typing short.
  const owed = React.useRef(new Set<string>())

  // The round on screen can change underneath (another phone advanced it).
  const match = cell && matches.find((m) => m.id === cell.matchId)
  const active = cell && match ? cell : null

  function scoresOf(m: Match): Scores {
    const stored = isScored(m) ? { A: m.gamesA, B: m.gamesB } : NONE
    const typed = drafts[m.id]
    if (!typed) return stored
    if (active?.matchId !== m.id) return isScored(m) ? stored : typed
    if (!active.correcting) return typed
    return { A: typed.A ?? stored.A, B: typed.B ?? stored.B }
  }

  const select = React.useCallback(
    (matchId: string, side: Side) => {
      const target = matches.find((m) => m.id === matchId)
      if (!target) return
      if (active?.matchId === matchId && drafts[matchId]) {
        setCell({ ...active, side })
        return
      }
      const correcting = isScored(target)
      // Half a result left behind before the stored one came from elsewhere.
      if (correcting) setDrafts(({ [matchId]: _, ...rest }) => rest)
      const waiting = matches.filter((m) => !isScored(m)).map((m) => m.id)
      owed.current = new Set(correcting ? [matchId] : [...(active ? owed.current : []), ...waiting])
      setCell({ matchId, side, correcting })
    },
    [matches, active, drafts],
  )

  const close = React.useCallback(() => {
    owed.current.clear()
    setCell(null)
  }, [])

  /** Starts at the first score that is missing. */
  function start() {
    const next = matches.find((m) => !isScored(m))
    if (!next) return
    owed.current = new Set(matches.filter((m) => !isScored(m)).map((m) => m.id))
    setCell({ matchId: next.id, side: scoresOf(next).A === null ? "A" : "B", correcting: false })
  }

  function enter(games: number) {
    if (!active || !match) return
    const typed = { ...(drafts[match.id] ?? NONE), [active.side]: games }
    const scores = active.correcting
      ? { A: typed.A ?? match.gamesA, B: typed.B ?? match.gamesB }
      : typed
    const complete = scores.A !== null && scores.B !== null
    if (complete && (scores.A !== match.gamesA || scores.B !== match.gamesB)) {
      onSubmit(match.id, scores.A!, scores.B!)
    }
    const over = complete && !(active.correcting && active.side === "A")
    if (over) owed.current.delete(match.id)
    setDrafts(({ [match.id]: _, ...rest }) => (over ? rest : { ...rest, [match.id]: typed }))

    if (!complete) {
      setCell({ ...active, side: active.side === "A" ? "B" : "A" })
      return
    }
    if (active.correcting) {
      setCell(active.side === "A" ? { ...active, side: "B" } : null)
      return
    }
    const at = matches.indexOf(match)
    const next = [...matches.slice(at + 1), ...matches.slice(0, at)].find((m) => !isScored(m))
    setCell(
      next
        ? { matchId: next.id, side: drafts[next.id]?.A != null ? "B" : "A", correcting: false }
        : null,
    )
  }

  return { owed, active, match: match ?? null, scoresOf, select, start, enter, close }
}
