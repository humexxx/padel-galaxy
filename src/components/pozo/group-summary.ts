import { wasLeftOpen } from "@/components/pozo/pozo-list-status"
import type { Pozo } from "@/lib/pozo/types"

export type GroupSummary = {
  count: number
  /** Someone is on court right now. */
  playing: boolean
  /** When the last pozo that got to start was played. */
  lastAt: number | null
}

/** What the pozos already on the page say about each group, by group id. */
export function summarizeGroups(pozos: Pozo[], now: number): Map<string, GroupSummary> {
  const byGroup = new Map<string, GroupSummary>()
  for (const pozo of pozos) {
    if (!pozo.groupId) continue
    const summary = byGroup.get(pozo.groupId) ?? { count: 0, playing: false, lastAt: null }
    summary.count += 1
    if (pozo.status !== "draft") {
      const at = pozo.finishedAt ?? pozo.startedAt ?? pozo.createdAt
      summary.lastAt = Math.max(summary.lastAt ?? 0, at)
      if (pozo.status !== "finished" && !wasLeftOpen(pozo, now)) summary.playing = true
    }
    byGroup.set(pozo.groupId, summary)
  }
  return byGroup
}

function startOfDay(ts: number): number {
  return new Date(ts).setHours(0, 0, 0, 0)
}

/**
 * A date as one says it: "hoy", "ayer", "el martes", "el 16 de diciembre", or
 * "el 16 dic" where there's little room.
 */
export function spokenDate(ts: number, now: number, month: "long" | "short" = "long"): string {
  const days = Math.round((startOfDay(now) - startOfDay(ts)) / 86_400_000)
  if (days <= 0) return "hoy"
  if (days === 1) return "ayer"
  const date = new Date(ts)
  if (days < 7) return `el ${date.toLocaleDateString("es-AR", { weekday: "long" })}`
  // The year goes without saying for the last months, even in January.
  const year = days < 330 ? undefined : "numeric"
  return `el ${date.toLocaleDateString("es-AR", { day: "numeric", month, year })}`
}

/**
 * "9 pozos · último el martes". An organizer's home only has the pozos they
 * ran or played, and the group may have more from someone else: with
 * `onlyMine` the count says so, or it wouldn't match the group's page.
 */
export function summaryLabel(
  summary: GroupSummary | undefined,
  now: number,
  onlyMine: boolean,
): string {
  if (!summary) return onlyMine ? "Sin pozos tuyos" : "Sin pozos todavía"
  const noun = summary.count === 1 ? "pozo" : "pozos"
  const whose = summary.count === 1 ? "tuyo" : "tuyos"
  const count = onlyMine ? `${summary.count} ${noun} ${whose}` : `${summary.count} ${noun}`
  if (summary.playing) return `${count} · en juego ahora`
  if (summary.lastAt === null) return count
  return `${count} · último ${spokenDate(summary.lastAt, now, "short")}`
}
