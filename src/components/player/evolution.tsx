import * as React from "react"

import {
  axisDates,
  formatMetric,
  metricUnit,
  metricValue,
  shortDate,
  type Metric,
} from "@/components/player/history"
import { Card, CardContent } from "@/components/ui/card"
import { LineChart } from "@/components/ui/line-chart"
import type { PlayerPozoStat } from "@/lib/player-stats"

const TITLES: Record<Metric, string> = {
  games: "Games ganados por pozo",
  matchesWon: "Partidos ganados por pozo",
  points: "Puntos por pozo",
  position: "Posición por pozo",
}

type Props = {
  /** Oldest first, one at least. */
  stats: PlayerPozoStat[]
  metric: Metric
}

/** One figure, pozo after pozo. */
export function Evolution({ stats, metric }: Props) {
  const points = React.useMemo(() => {
    const ticks = axisDates(stats)
    return stats.map((s, i) => ({
      id: s.pozoId,
      value: metricValue(s, metric),
      tick: ticks[i],
      label: [
        s.pozoName,
        shortDate(s.date),
        `${formatMetric(metricValue(s, metric), metric)} ${metricUnit(s, metric)}`,
        metric !== "position" && placeOf(s),
      ]
        .filter(Boolean)
        .join(", "),
    }))
  }, [stats, metric])
  const byId = React.useMemo(() => new Map(stats.map((s) => [s.pozoId, s])), [stats])

  return (
    <Card>
      <CardContent>
        <h2 className="sr-only">Evolución</h2>
        {stats.length === 1 ? (
          <>
            <Reading stat={stats[0]} metric={metric} />
            <p className="mt-4 text-sm text-muted-foreground">
              Desde el segundo pozo, acá se ve la evolución.
            </p>
          </>
        ) : (
          <LineChart
            points={points}
            label={TITLES[metric]}
            ranking={metric === "position"}
            formatValue={(value) => formatMetric(value, metric)}
          >
            {(point) => <Reading stat={byId.get(point.id)!} metric={metric} />}
          </LineChart>
        )}
      </CardContent>
    </Card>
  )
}

function placeOf(stat: PlayerPozoStat): string {
  return `${formatMetric(stat.finalPosition, "position")} ${metricUnit(stat, "position")}`
}

/** One pozo's result, in a block that keeps its height whatever it says. */
function Reading({ stat, metric }: { stat: PlayerPozoStat; metric: Metric }) {
  return (
    <div>
      <p className="truncate leading-11">
        <span className="font-rounded text-[2.25rem]">
          {formatMetric(metricValue(stat, metric), metric)}
        </span>{" "}
        <span className="text-base text-muted-foreground">{metricUnit(stat, metric)}</span>
      </p>
      <p className="truncate text-base leading-6">{stat.pozoName}</p>
      <p className="truncate text-sm leading-5 text-muted-foreground">
        {shortDate(stat.date)}
        {metric !== "position" && ` · ${placeOf(stat)}`}
      </p>
    </div>
  )
}
