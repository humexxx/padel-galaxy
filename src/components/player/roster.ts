import { normalizeName, type PlayerRecord } from "@/lib/players"

export type AccountState = "linked" | "invited" | "none"

export function accountState(
  player: Pick<PlayerRecord, "linkedUid" | "invitedAt">,
): AccountState {
  if (player.linkedUid) return "linked"
  if (player.invitedAt) return "invited"
  return "none"
}

// Spanish order: accents don't count, and ñ is a letter of its own after n.
const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true })

function byName(a: PlayerRecord, b: PlayerRecord): number {
  return collator.compare(a.name.trim(), b.name.trim())
}

export function sortByName(players: PlayerRecord[]): PlayerRecord[] {
  return [...players].sort(byName)
}

/** The letter a name is filed under. Numbers and symbols share "#". */
function letterOf(name: string): string {
  const first = [...name.trim().normalize("NFC")][0]?.toLocaleUpperCase("es") ?? ""
  if (first === "Ñ") return first
  const base = [...first.normalize("NFD")][0] ?? ""
  return /\p{L}/u.test(base) ? base : "#"
}

export type RosterSection = { letter: string; players: PlayerRecord[] }

/** The roster as an address book: one section per letter, "#" at the end. */
export function groupByLetter(players: PlayerRecord[]): RosterSection[] {
  const sections = new Map<string, PlayerRecord[]>()
  for (const player of sortByName(players)) {
    const letter = letterOf(player.name)
    const section = sections.get(letter)
    if (section) section.push(player)
    else sections.set(letter, [player])
  }
  return [...sections]
    .map(([letter, list]) => ({ letter, players: list }))
    .sort(
      (a, b) =>
        Number(a.letter === "#") - Number(b.letter === "#") ||
        collator.compare(a.letter, b.letter),
    )
}

/**
 * Players whose name has every word that was typed, in any order. The ones
 * with words that start that way go first: "an" is Ana before Santiago.
 */
export function searchRoster(players: PlayerRecord[], query: string): PlayerRecord[] {
  const words = normalizeName(query).split(/\s+/).filter(Boolean)
  const rank = (p: PlayerRecord) =>
    words.every((w) => ` ${p.nameLower}`.includes(` ${w}`)) ? 0 : 1
  return players
    .filter((p) => words.every((w) => p.nameLower.includes(w)))
    .sort((a, b) => rank(a) - rank(b) || byName(a, b))
}

/**
 * Who could be the same person under another name: "Juan" or "Juan P" for
 * Juan Pérez. The same first name is the best clue, then any other word
 * they share.
 */
export function similarPlayers(player: PlayerRecord, players: PlayerRecord[]): PlayerRecord[] {
  const alike = (a: string, b: string) =>
    Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a))
  const mine = player.nameLower.split(/\s+/)
  const score = (p: PlayerRecord) => {
    const theirs = p.nameLower.split(/\s+/)
    if (alike(mine[0], theirs[0])) return 2
    return mine.some((a) => theirs.some((b) => alike(a, b))) ? 1 : 0
  }
  return players
    .filter((p) => p.id !== player.id && score(p) > 0)
    .sort((a, b) => score(b) - score(a) || byName(a, b))
}
