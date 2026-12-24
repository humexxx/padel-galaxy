import { EMPTY_SLOT, firstName, isFilled, pairsOf } from "@/components/pozo/form/slots"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import type { PlayerRecord } from "@/lib/players"
import { teamsOf } from "@/lib/pozo/format"
import type { Pozo } from "@/lib/pozo/types"

export type Lineup = { slots: PlayerSelection[]; courts: number }

type Input = {
  /** The latest first. */
  pozos: Pozo[]
  players: PlayerRecord[]
  /** Only their own pozos count: an admin sees everybody's. */
  ownerId: string | undefined
  byPairs: boolean
}

/**
 * Who played this organizer's last pozo, to start the next one from there. By
 * pairs, the last one that was by pairs. Whoever isn't in the roster any more
 * is left out: from a pair, only them.
 */
export function lastLineup({ pozos, players, ownerId, byPairs }: Input): Lineup | null {
  const last = pozos.find((p) => p.ownerId === ownerId && (!byPairs || teamsOf(p)))
  if (!last) return null
  const byId = new Map(players.map((p) => [p.id, p]))
  const slot = (id: string): PlayerSelection => {
    const player = byId.get(id)
    return player ? { id, name: player.name } : EMPTY_SLOT
  }
  const slots = byPairs
    ? teamsOf(last)!
        .map((team) => [slot(team.playerA), slot(team.playerB)])
        .filter((pair) => pair.some(isFilled))
        .flat()
    : last.players.map((p) => slot(p.id)).filter(isFilled)
  // A single one isn't a lineup to repeat.
  return slots.length > (byPairs ? 2 : 1) ? { slots, courts: last.config.courts } : null
}

/** First names, to recognize them at a glance: "Ana, Bruno, Carla…" or, by
 *  pairs, "Ana y Bruno · Carla y Diego…". */
export function lineupNames({ slots }: Lineup, byPairs: boolean): string {
  if (!byPairs) return slots.map(firstName).join(", ")
  return pairsOf(slots)
    .map(({ players }) => players.filter(isFilled).map(firstName).join(" y "))
    .join(" · ")
}
