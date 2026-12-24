import { isSamePlayer } from "@/components/pozo/form/slots"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { findPlayerByName, normalizeName, type PlayerRecord } from "@/lib/players"

export type PlayerOption = {
  player: PlayerSelection
  /** Has an account of their own. */
  linked: boolean
  /** Isn't anybody yet: picking it creates a player with the typed name. */
  create: boolean
}

export type PlayerSection = { title?: string; options: PlayerOption[] }

type Input = {
  players: PlayerRecord[]
  /** The latest to play first. */
  recentIds?: ReadonlySet<string>
  /** Picked already. The ones still without a record are only known from here. */
  chosen: PlayerSelection[]
  /** They play together, so nobody can share a name with one of them. */
  multiple?: boolean
  /** With it, a namesake in another organizer's roster doesn't count as the
   *  same person when deciding whether the typed name can be created. */
  ownerId?: string
  query: string
}

const MAX_RECENT = 24
/** Longer rosters are for searching, not for scrolling. */
const MAX_ROWS = 100

function toOption(player: PlayerRecord): PlayerOption {
  return {
    player: { id: player.id, name: player.name },
    linked: Boolean(player.linkedUid),
    create: false,
  }
}

/** What to list for what has been typed, and how many didn't fit. */
export function playerOptions(input: Input): { sections: PlayerSection[]; hidden: number } {
  return normalizeName(input.query) ? searchResults(input) : wholeRoster(input)
}

function wholeRoster({ players, recentIds }: Input) {
  const recent: PlayerRecord[] = []
  if (recentIds?.size) {
    const byId = new Map(players.map((p) => [p.id, p]))
    for (const id of recentIds) {
      const player = byId.get(id)
      if (player) recent.push(player)
      if (recent.length === MAX_RECENT) break
    }
  }
  const shown = new Set(recent)
  const others = players.filter((p) => !shown.has(p))
  const sections: PlayerSection[] = [
    { title: "Recientes", options: recent.map(toOption) },
    {
      title: recent.length > 0 ? "Otros jugadores" : "Jugadores",
      options: others.slice(0, MAX_ROWS).map(toOption),
    },
  ]
  return {
    sections: sections.filter((s) => s.options.length > 0),
    hidden: Math.max(0, others.length - MAX_ROWS),
  }
}

/** The whole name, its first words, how it starts, how a later word starts, or
 *  anywhere in it. Lower is better. */
function matchTier(name: string, key: string): number {
  if (name === key) return 0
  if (name.startsWith(`${key} `)) return 1
  if (name.startsWith(key)) return 2
  return name.includes(` ${key}`) ? 3 : 4
}

function searchResults({ players, recentIds, chosen, multiple, ownerId, query }: Input) {
  const key = normalizeName(query)
  const matches = [
    ...players.map((p) => ({ name: p.nameLower, option: toOption(p) })),
    ...chosen
      .filter((c) => !c.id)
      .map((player) => ({
        name: normalizeName(player.name),
        option: { player, linked: false, create: false },
      })),
  ].filter(({ name }) => name.includes(key))

  // Enter takes the first result, so the order matters. Among people who match
  // equally well, the ones already chosen go after: typing "martin" again means
  // the other Martín.
  const rank = ({ name, option }: (typeof matches)[number]) =>
    4 * matchTier(name, key) +
    (isChosen(option, chosen) ? 2 : 0) +
    (option.player.id && recentIds?.has(option.player.id) ? 0 : 1)
  const found = matches
    .map((match) => ({ option: match.option, rank: rank(match) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ option }) => option)

  const own = ownerId ? players.filter((p) => p.ownerId === ownerId) : players
  const taken = chosen.some((c) => (multiple || !c.id) && normalizeName(c.name) === key)
  const canCreate = !taken && !findPlayerByName(own, query)

  const options: PlayerOption[] = [
    ...found.slice(0, MAX_ROWS),
    ...(canCreate
      ? [{ player: { id: null, name: query.trim() }, linked: false, create: true }]
      : []),
  ]
  return {
    sections: options.length > 0 ? [{ options }] : [],
    hidden: Math.max(0, found.length - MAX_ROWS),
  }
}

/** Who the typed text is when nobody was picked from the results, if there is
 *  no doubt about it: the one with that exact name, or a name nobody has.
 *  Another organizer's namesake is never assumed: he would bring his account
 *  and his statistics along. */
export function typedPlayer(input: Input): PlayerSelection | null {
  const key = normalizeName(input.query)
  if (!key) return null
  const { ownerId } = input
  const players = input.players.filter(
    (p) => !ownerId || p.ownerId === ownerId || p.nameLower !== key,
  )
  const [first] = searchResults({ ...input, players }).sections.flatMap((s) => s.options)
  if (!first || isChosen(first, input.chosen)) return null
  return first.create || normalizeName(first.player.name) === key ? first.player : null
}

export function isChosen(option: PlayerOption, chosen: PlayerSelection[]): boolean {
  return !option.create && chosen.some((c) => isSamePlayer(c, option.player))
}
