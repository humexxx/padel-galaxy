import { Link } from "react-router"

import { formatMetric, metricValue, shortDate } from "@/components/player/history"
import { MEDALS } from "@/components/pozo/medals"
import { List, ListSection } from "@/components/ui/list"
import type { PlayerPozoStat } from "@/lib/player-stats"
import type { StandingsSort } from "@/lib/pozo/standings"
import { cn } from "@/lib/utils"

type Props = {
  title: string
  /** Oldest first, as the chart wants them. */
  stats: PlayerPozoStat[]
  ranking: StandingsSort
  groupNames: Map<string, string>
}

/** The pozos behind the figures, the latest first. */
export function PozoHistoryList({ title, stats, ranking, groupNames }: Props) {
  return (
    <ListSection title={title}>
      <List>
        {[...stats].reverse().map((s) => (
          <PozoRow
            key={s.pozoId}
            stat={s}
            ranking={ranking}
            group={s.groupId ? groupNames.get(s.groupId) : undefined}
          />
        ))}
      </List>
    </ListSection>
  )
}

function PozoRow({
  stat,
  ranking,
  group,
}: {
  stat: PlayerPozoStat
  ranking: StandingsSort
  group?: string
}) {
  const details = [shortDate(stat.date), stat.byPairs && "Por parejas", group].filter(
    (detail) => typeof detail === "string",
  )
  return (
    <li className="flex rounded-[4px] bg-card text-card-foreground first:rounded-t-[20px] last:rounded-b-[20px]">
      <Link
        to={`/pozos/${stat.pozoId}`}
        className="flex min-w-0 flex-1 items-center gap-4 rounded-[inherit] py-3 pr-4 pl-3 transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-foreground/10"
      >
        <Place stat={stat} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base leading-6">{stat.pozoName}</span>
          <Details items={details} />
        </span>
        <Figure stat={stat} ranking={ranking} />
      </Link>
    </li>
  )
}

/**
 * "25 nov · Por parejas · Empresas". Every detail brings the dot before it,
 * and the one that starts a line falls outside of the box: however they
 * wrap, no line starts or ends with a dot.
 */
function Details({ items }: { items: string[] }) {
  return (
    <span className="block overflow-hidden text-sm leading-5 text-muted-foreground">
      <span className="-ml-3 flex flex-wrap">
        {items.map((item, i) => (
          <span key={i} className="flex">
            <span aria-hidden className="w-3 shrink-0 text-center">
              ·
            </span>{" "}
            <span className="wrap-anywhere">{item}</span>{" "}
          </span>
        ))}
      </span>
    </span>
  )
}

function Place({ stat }: { stat: PlayerPozoStat }) {
  return (
    <span
      className={cn(
        "flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl",
        MEDALS[stat.finalPosition - 1] ?? "bg-muted text-muted-foreground",
      )}
    >
      <span className="sr-only">Posición </span>
      <span className="text-base leading-5 font-medium">{stat.finalPosition}°</span>
      <span className="text-xs">
        {" de "}
        {stat.playerCount}
      </span>
    </span>
  )
}

function Figure({ stat, ranking }: { stat: PlayerPozoStat; ranking: StandingsSort }) {
  const value = metricValue(stat, ranking)
  const [unit, rest] = {
    games: [value === 1 ? "game" : "games"],
    matchesWon: [
      value === 1 ? "ganado" : "ganados",
      `${stat.matchesLost} ${stat.matchesLost === 1 ? "perdido" : "perdidos"}`,
    ],
    points: [value === 1 ? "punto" : "puntos"],
  }[ranking]
  return (
    <span className="shrink-0 text-right text-sm leading-5 text-muted-foreground">
      <span className="text-base leading-6 text-foreground">{formatMetric(value, ranking)}</span>{" "}
      {unit}
      {rest && <span className="block">{rest}</span>}
    </span>
  )
}
