import type { GroupRecord } from "@/lib/groups"
import { normalizeName } from "@/lib/players"
import { computePozoStandings, finalRoundOrder, rankStandings } from "@/lib/pozo/standings"
import type { PlayerStanding, Pozo } from "@/lib/pozo/types"

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Sliding windows, not calendar periods: people look for "the last month",
 * and on the 2nd "this month" would leave them with nothing.
 */
export type Period = "all" | "30" | "90" | "365"

export const PERIODS: { value: Period; label: string }[] = [
  { value: "all", label: "Cualquier fecha" },
  { value: "30", label: "Últimos 30 días" },
  { value: "90", label: "Últimos 90 días" },
  { value: "365", label: "Último año" },
]

/** Split at 8, the usual size: the small ones and the tournaments. */
export type Size = "all" | "lt8" | "8" | "gt8"

export const SIZES: { value: Size; label: string }[] = [
  { value: "all", label: "Cualquier cantidad" },
  { value: "lt8", label: "Menos de 8 jugadores" },
  { value: "8", label: "8 jugadores" },
  { value: "gt8", label: "Más de 8 jugadores" },
]

/** Values of the group filter that aren't a group's id. */
export const ANY_GROUP = "__all__"
export const NO_GROUP = "__none__"

export type HistoryFilters = { period: Period; groupId: string; size: Size }

export const NO_FILTERS: HistoryFilters = { period: "all", groupId: ANY_GROUP, size: "all" }

export function hasFilters({ period, groupId, size }: HistoryFilters): boolean {
  return period !== "all" || groupId !== ANY_GROUP || size !== "all"
}

export type HistoryEntry = {
  pozo: Pozo
  /** When it was played. */
  at: number
  /** Null without a group, undefined while its name is still loading. */
  groupName: string | null | undefined
  /** Everything a search looks at, normalized once and not on every key. */
  searchText: string
}

/** The finished pozos, latest first. `groups` is null until they load. */
export function buildHistory(
  pozos: Pozo[],
  groups: Pick<GroupRecord, "id" | "name">[] | null,
): HistoryEntry[] {
  const groupNames = groups && new Map(groups.map((g) => [g.id, g.name]))

  function groupNameOf({ groupId }: Pozo) {
    if (!groupId) return null
    return groupNames ? groupNames.get(groupId) || null : undefined
  }

  return pozos
    .filter((pozo) => pozo.status === "finished")
    .map((pozo) => {
      const groupName = groupNameOf(pozo)
      return {
        pozo,
        at: pozo.finishedAt ?? pozo.createdAt,
        groupName,
        searchText: [pozo.name, groupName ?? "", ...pozo.players.map((p) => p.name)]
          .map(normalizeName)
          .join("\n"),
      }
    })
    .sort((a, b) => b.at - a.at)
}

function searchWords(query: string): string[] {
  return normalizeName(query).split(/\s+/).filter(Boolean)
}

function fitsSize(playerCount: number, size: Size): boolean {
  switch (size) {
    case "all":
      return true
    case "lt8":
      return playerCount < 8
    case "8":
      return playerCount === 8
    case "gt8":
      return playerCount > 8
  }
}

/** Every word has to be somewhere in the pozo: "caro martes" finds the ones
 *  Caro played on Tuesdays. */
export function filterHistory(
  entries: HistoryEntry[],
  { period, groupId, size }: HistoryFilters,
  query: string,
  now: number,
): HistoryEntry[] {
  const since = period === "all" ? -Infinity : now - Number(period) * DAY_MS
  const words = searchWords(query)
  return entries.filter(({ pozo, at, searchText }) => {
    if (at < since) return false
    if (groupId === NO_GROUP && pozo.groupId) return false
    if (groupId !== ANY_GROUP && groupId !== NO_GROUP && pozo.groupId !== groupId) return false
    if (!fitsSize(pozo.players.length, size)) return false
    return words.every((word) => searchText.includes(word))
  })
}

export type HistoryMonth = { key: string; title: string; entries: HistoryEntry[] }

/** Splits a sorted list by month: "Diciembre", or "Diciembre 2025" once the
 *  year is another one. */
export function groupByMonth(entries: HistoryEntry[], now: number): HistoryMonth[] {
  const thisYear = new Date(now).getFullYear()
  const months: HistoryMonth[] = []
  for (const entry of entries) {
    const date = new Date(entry.at)
    const year = date.getFullYear()
    const key = `${year}-${date.getMonth()}`
    const last = months.at(-1)
    if (last?.key === key) {
      last.entries.push(entry)
      continue
    }
    const name = date.toLocaleDateString("es-AR", { month: "long" })
    const title = name.charAt(0).toUpperCase() + name.slice(1)
    months.push({ key, title: year === thisYear ? title : `${title} ${year}`, entries: [entry] })
  }
  return months
}

/** The day inside its month: "Hoy", "Ayer", "mié 16". */
export function dayLabel(at: number, now: number): string {
  const today = new Date(now)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  const date = new Date(at)
  if (date.toDateString() === today.toDateString()) return "Hoy"
  if (date.toDateString() === yesterday.toDateString()) return "Ayer"
  return date.toLocaleDateString("es-AR", { weekday: "short", day: "numeric" })
}

const tables = new WeakMap<Pozo, PlayerStanding[]>()

/** The final table by games, the one the podium shows, so the list names the
 *  same winner as the pozo's own page. Kept: rows are drawn again on every key. */
function finalTable(pozo: Pozo): PlayerStanding[] {
  let table = tables.get(pozo)
  if (!table) {
    table = rankStandings(computePozoStandings(pozo), "games", pozo.matches, finalRoundOrder(pozo))
    tables.set(pozo, table)
  }
  return table
}

/** Without a single result the table is in alphabetical order: nobody won. */
function hasResults(pozo: Pozo): boolean {
  return pozo.matches.some((m) => m.gamesA !== null && m.gamesB !== null)
}

function namesOf({ player, partner }: PlayerStanding): string[] {
  return partner ? [player.name, partner.name] : [player.name]
}

/** Who won: a name, or two for a pair. */
export function winnersOf(pozo: Pozo): string[] | null {
  const first = hasResults(pozo) ? finalTable(pozo)[0] : undefined
  return first ? namesOf(first) : null
}

/** Where a player finished, or null if they weren't in it or nobody scored. */
export function placeOf(pozo: Pozo, playerId: string): number | null {
  if (!hasResults(pozo)) return null
  const index = finalTable(pozo).findIndex(
    ({ player, partner }) => player.id === playerId || partner?.id === playerId,
  )
  return index < 0 ? null : index + 1
}

const both = new Intl.ListFormat("es", { type: "conjunction" })

/** `viewerId` is the player the viewer is, if any: "Ganaste con Juan Ruiz". */
export function winnerLabel(pozo: Pozo, viewerId?: string): string {
  const winners = winnersOf(pozo)
  if (!winners) return "Sin resultados"
  if (viewerId && placeOf(pozo, viewerId) === 1) {
    const { player, partner } = finalTable(pozo)[0]
    if (!partner) return "Ganaste"
    return `Ganaste con ${player.id === viewerId ? partner.name : player.name}`
  }
  return `${winners.length > 1 ? "Ganaron" : "Ganó"} ${both.format(winners)}`
}

/**
 * Why a search brought up a pozo whose row doesn't show what was typed: the
 * players it found, with where they finished. Null when the row speaks for
 * itself.
 */
export function foundLabel({ pozo, groupName }: HistoryEntry, query: string): string | null {
  const words = searchWords(query)
  if (words.length === 0) return null
  const inRow = [pozo.name, groupName ?? "", ...(winnersOf(pozo) ?? [])].map(normalizeName)
  const unseen = words.filter((word) => !inRow.some((text) => text.includes(word)))
  if (unseen.length === 0) return null

  const hits = pozo.players
    .map(({ id, name }) => ({ id, name, text: normalizeName(name) }))
    .filter(({ text }) => unseen.some((word) => text.includes(word)))
    .map((hit) => ({ ...hit, matched: words.filter((word) => hit.text.includes(word)).length }))
  const best = Math.max(...hits.map((hit) => hit.matched))
  const found = hits
    .filter((hit) => hit.matched === best)
    .map(({ id, name }) => ({ name, place: placeOf(pozo, id) }))
    .sort((a, b) => (a.place ?? 0) - (b.place ?? 0))
  if (found.length === 0) return null
  if (found.length === 1) {
    const [{ name, place }] = found
    return place ? `${name}, ${place}° puesto` : name
  }
  const shown = found.slice(0, 2).map(({ name, place }) => (place ? `${name}, ${place}°` : name))
  return shown.join(" · ") + (found.length > 2 ? ` y ${found.length - 2} más` : "")
}
