import type { PlayerPozoStat } from "@/lib/player-stats"
import type { StandingsSort } from "@/lib/pozo/standings"

/** What is being looked at: the figure one of the rankings goes by, or the
 *  place it ended up giving. */
export type Metric = StandingsSort | "position"

export const METRICS: { value: Metric; label: string }[] = [
  { value: "games", label: "Games" },
  { value: "matchesWon", label: "Partidos" },
  { value: "points", label: "Puntos" },
  { value: "position", label: "Posición" },
]

export type Period = "all" | "7" | "30" | "90"

export const PERIODS: { value: Period; label: string }[] = [
  { value: "all", label: "Cualquier fecha" },
  { value: "7", label: "Últimos 7 días" },
  { value: "30", label: "Últimos 30 días" },
  { value: "90", label: "Últimos 90 días" },
]

export type HistoryFilters = {
  period: Period
  /** Empty means every group, and also the pozos without one. */
  groupIds: ReadonlySet<string>
}

const DAY_MS = 24 * 60 * 60 * 1000

export function filterHistory(
  history: PlayerPozoStat[],
  { period, groupIds }: HistoryFilters,
  now: number = Date.now(),
): PlayerPozoStat[] {
  const since = period === "all" ? -Infinity : now - Number(period) * DAY_MS
  return history.filter(
    (h) =>
      h.date >= since && (groupIds.size === 0 || (h.groupId !== null && groupIds.has(h.groupId))),
  )
}

export function metricValue(stat: PlayerPozoStat, metric: Metric): number {
  switch (metric) {
    case "games":
      return stat.gamesWon
    case "matchesWon":
      return stat.matchesWon
    case "points":
      return stat.points
    case "position":
      return stat.finalPosition
  }
}

/**
 * What goes after the figure to make it a sentence: "21" + "games",
 * "3" + "ganados, 4 perdidos", "2°" + "de 4 parejas".
 */
export function metricUnit(stat: PlayerPozoStat, metric: Metric): string {
  switch (metric) {
    case "games":
      return stat.gamesWon === 1 ? "game" : "games"
    case "matchesWon":
      return `${stat.matchesWon === 1 ? "ganado" : "ganados"}, ${stat.matchesLost} ${
        stat.matchesLost === 1 ? "perdido" : "perdidos"
      }`
    case "points":
      return stat.points === 1 ? "punto" : "puntos"
    case "position":
      return `de ${stat.playerCount}${stat.byPairs ? " parejas" : ""}`
  }
}

/** The figure as it is written: a place carries its "°". */
export function formatMetric(value: number, metric: Metric): string {
  return metric === "position" ? `${value}°` : String(value)
}

const dayAndMonth = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" })
const monthAndYear = new Intl.DateTimeFormat("es-AR", { month: "short", year: "numeric" })

/** "19 sept", with the year only when it isn't this one. */
export function shortDate(ts: number): string {
  const date = new Date(ts)
  const text = dayAndMonth.format(date)
  return date.getFullYear() === new Date().getFullYear() ? text : `${text} ${date.getFullYear()}`
}

/** Dates for the chart's axis: the day, or the month once they span a year. */
export function axisDates(history: PlayerPozoStat[]): string[] {
  const span = history.length > 0 ? history[history.length - 1].date - history[0].date : 0
  const format = span > 300 * DAY_MS ? monthAndYear : dayAndMonth
  return history.map((h) => format.format(new Date(h.date)))
}
