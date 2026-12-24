import * as React from "react"
import { useSearchParams } from "react-router"

import { MAX_LINES, type Slots } from "@/components/pozo/group-chart-data"
import { rangeFor, type CalendarPeriod, type DateRange } from "@/lib/group-stats"
import type { StandingsSort } from "@/lib/pozo/standings"
import type { Pozo } from "@/lib/pozo/types"

export type GroupPeriod = CalendarPeriod | "all"

/** Shortest first. */
export const PERIODS: { value: GroupPeriod; label: string; param: string }[] = [
  { value: "month", label: "Este mes", param: "mes" },
  { value: "quarter", label: "Este trimestre", param: "trimestre" },
  { value: "semester", label: "Este semestre", param: "semestre" },
  { value: "year", label: "Este año", param: "anio" },
  { value: "all", label: "Todos los pozos", param: "todos" },
]

const METRIC_PARAMS: Record<StandingsSort, string> = {
  games: "games",
  matchesWon: "partidos",
  points: "puntos",
}

export function periodRange(period: GroupPeriod, now?: Date): DateRange {
  return period === "all" ? { start: 0, end: Infinity } : rangeFor(period, now)
}

export function periodLabel(period: GroupPeriod): string {
  return PERIODS.find((p) => p.value === period)!.label
}

function finishedIn(pozos: Pozo[], period: GroupPeriod, now?: Date): number {
  const { start, end } = periodRange(period, now)
  return pozos.filter((p) => {
    const at = p.finishedAt ?? p.createdAt
    return p.status === "finished" && at >= start && at < end
  }).length
}

/**
 * The shortest period that has at least two pozos to compare, or one if
 * there are no more. A period that has just started is an empty table.
 */
export function defaultPeriod(pozos: Pozo[], now?: Date): GroupPeriod {
  for (const enough of [2, 1]) {
    const found = PERIODS.find(({ value }) => finishedIn(pozos, value, now) >= enough)
    if (found) return found.value
  }
  return "month"
}

/** Where to go from a period without pozos: the next one that has some. */
export function nextPeriodWithPozos(
  pozos: Pozo[],
  period: GroupPeriod,
  now?: Date,
): GroupPeriod | null {
  const longer = PERIODS.slice(PERIODS.findIndex((p) => p.value === period) + 1)
  return longer.find(({ value }) => finishedIn(pozos, value, now) > 0)?.value ?? null
}

export type GroupView = {
  /** Null until the user picks one. */
  period: GroupPeriod | null
  metric: StandingsSort
  /** Count only each player's best pozo of the week. */
  weekly: boolean
  /** Every row of the table, not just the first ones. */
  expanded: boolean
  /** The players on the chart. Null until the user touches them. */
  lines: Slots | null
}

export function readGroupView(params: URLSearchParams): GroupView {
  const metric = Object.entries(METRIC_PARAMS).find(([, p]) => p === params.get("orden"))?.[0]
  const lines = params.get("jugadores")
  return {
    period: PERIODS.find((p) => p.param === params.get("periodo"))?.value ?? null,
    metric: (metric as StandingsSort | undefined) ?? "games",
    weekly: params.has("semanal"),
    expanded: params.has("completa"),
    // A free slot is an empty id: "ana  leo" keeps Leo's third colour.
    lines: lines === null ? null : lines.split(" ", MAX_LINES).map((id) => id || null),
  }
}

export function writeGroupView(view: GroupView): URLSearchParams {
  const params = new URLSearchParams()
  if (view.period) params.set("periodo", PERIODS.find((p) => p.value === view.period)!.param)
  if (view.metric !== "games") params.set("orden", METRIC_PARAMS[view.metric])
  if (view.weekly) params.set("semanal", "1")
  if (view.expanded) params.set("completa", "1")
  if (view.lines) params.set("jugadores", view.lines.map((id) => id ?? "").join(" "))
  return params
}

/**
 * How the group is being looked at. It lives in the URL, so it's all still
 * there after opening a player and coming back, and a link shows the same
 * table to whoever gets it.
 */
export function useGroupView(): [GroupView, (patch: Partial<GroupView>) => void] {
  const [params, setParams] = useSearchParams()
  const view = React.useMemo(() => readGroupView(params), [params])
  return [view, (patch) => setParams(writeGroupView({ ...view, ...patch }), { replace: true })]
}
