import * as React from "react"

import { FilterListIcon, ShowChartIcon } from "@/components/icons"
import { Evolution } from "@/components/player/evolution"
import {
  filterHistory,
  METRICS,
  PERIODS,
  type Metric,
  type Period,
} from "@/components/player/history"
import { PozoHistoryList } from "@/components/player/pozo-history-list"
import { useRememberedState } from "@/hooks/use-remembered-state"
import { GroupMultiSelect } from "@/components/pozo/group-multi-select"
import { Button } from "@/components/ui/button"
import { ChipRow, SelectChip } from "@/components/ui/chip"
import { EmptyState } from "@/components/ui/empty-state"
import { ListSkeleton } from "@/components/ui/list"
import { Skeleton } from "@/components/ui/skeleton"
import { Stat, StatGroup } from "@/components/ui/stat"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { GroupRecord } from "@/lib/groups"
import { summarizeHistory, type PlayerPozoStat } from "@/lib/player-stats"
import type { StandingsSort } from "@/lib/pozo/standings"
import { cn } from "@/lib/utils"

/** Whose history this is for the person looking at it. */
export type Relation =
  /** Their own. */
  | "self"
  /** Anyone's, in full: they organize the pozos. */
  | "organizer"
  /** Another player's, of which they only get the pozos they were in too. */
  | "rival"

const COPY: Record<Relation, { list: string; empty: string; emptyHelp: string }> = {
  self: {
    list: "Pozos jugados",
    empty: "Todavía no jugaste ningún pozo",
    emptyHelp: "Cuando termine el primero, acá vas a ver tus resultados y cómo venís.",
  },
  organizer: {
    list: "Pozos jugados",
    empty: "Todavía no jugó ningún pozo",
    emptyHelp: "Cuando termine el primero, acá vas a ver sus resultados y cómo viene.",
  },
  rival: {
    list: "Pozos que jugaron juntos",
    empty: "Todavía no jugaron juntos",
    emptyHelp: "Acá vas a ver cómo le fue en los pozos en los que coincidan.",
  },
}

const RANKINGS: Record<StandingsSort, string> = {
  games: "Posiciones por games ganados",
  matchesWon: "Posiciones por partidos ganados",
  points: "Posiciones por puntos: 3 por ganar, 1 por empatar",
}

// Shared with the placeholders, so nothing moves when the data arrives.
const CONTROLS = "space-y-2 lg:flex lg:items-start lg:gap-4 lg:space-y-0"
const TABS = "lg:w-[25rem] lg:shrink-0"
// The row's own padding is there for the fingers, it isn't meant as space.
const CHIPS = "-mb-2 lg:mb-0 lg:py-1"
const PANES =
  "space-y-6 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-6 lg:space-y-0"

type Props = {
  relation: Relation
  /** Oldest first, with the positions of `ranking`. */
  history: PlayerPozoStat[]
  groups: GroupRecord[]
  metric: Metric
  onMetricChange: (metric: Metric) => void
  ranking: StandingsSort
}

/** A player's results: what to look at, the totals, the evolution, the pozos. */
export function PlayerHistory({
  relation,
  history,
  groups,
  metric,
  onMetricChange,
  ranking,
}: Props) {
  const [period, setPeriod] = useRememberedState<Period>("player-period", "all")
  const [groupIds, setGroupIds] = useRememberedState<ReadonlySet<string>>(
    "player-groups",
    new Set(),
  )
  const stats = React.useMemo(
    () => filterHistory(history, { period, groupIds }),
    [history, period, groupIds],
  )
  const groupNames = React.useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups])
  const playedGroups = React.useMemo(() => {
    const ids = new Set(history.map((h) => h.groupId))
    const played = groups.filter((g) => ids.has(g.id))
    // One group that every pozo is in has nothing to tell apart.
    return played.length === 1 && ids.size === 1 ? [] : played
  }, [history, groups])

  const copy = COPY[relation]
  if (history.length === 0) {
    return (
      <EmptyState icon={ShowChartIcon} title={copy.empty}>
        {copy.emptyHelp}
      </EmptyState>
    )
  }

  function clearFilters() {
    setPeriod("all")
    setGroupIds(new Set())
  }

  const filtering = stats.length < history.length
  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {filtering && (stats.length === 1 ? "1 pozo" : `${stats.length} pozos`)}
      </p>
      <div className={CONTROLS}>
        <Tabs
          value={metric}
          onValueChange={(next) => onMetricChange(next as Metric)}
          className={TABS}
        >
          <TabsList variant="connected" aria-label="Qué mirar">
            {METRICS.map((m) => (
              <TabsTrigger
                key={m.value}
                value={m.value}
                className="px-1"
              >
                {m.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {history.length > 1 && (
          <ChipRow className={CHIPS}>
            <SelectChip
              label="Período"
              value={period}
              neutral="all"
              options={PERIODS}
              onChange={(next) => setPeriod(next as Period)}
            />
            {playedGroups.length > 0 && (
              <GroupMultiSelect groups={playedGroups} value={groupIds} onChange={setGroupIds} />
            )}
          </ChipRow>
        )}
      </div>

      {stats.length === 0 ? (
        <EmptyState
          icon={FilterListIcon}
          title="Ningún pozo coincide"
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Borrar filtros
            </Button>
          }
        />
      ) : (
        <div className={PANES}>
          <div className="space-y-4">
            <Totals stats={stats} ranking={ranking} />
            <Evolution stats={stats} metric={metric} />
          </div>
          <PozoHistoryList
            title={copy.list}
            stats={stats}
            ranking={ranking}
            groupNames={groupNames}
          />
        </div>
      )}
    </div>
  )
}

function Totals({ stats, ranking }: { stats: PlayerPozoStat[]; ranking: StandingsSort }) {
  const { pozos, wins, podiums, averagePosition } = summarizeHistory(stats)
  return (
    <section aria-label="Resumen" className="space-y-2">
      {/* Nothing lines up under these: digits of equal width would leave a
          hole around the comma. */}
      <StatGroup>
        <Stat label="Pozos" value={pozos} />
        <Stat label="Ganados" value={wins} />
        <Stat label="Podios" value={podiums} />
        <Stat
          label="Promedio"
          value={averagePosition === null ? "–" : `${averagePosition.toLocaleString("es-AR")}°`}
        />
      </StatGroup>
      <p className="px-4 text-xs text-muted-foreground">{RANKINGS[ranking]}</p>
    </section>
  )
}

export function PlayerHistorySkeleton() {
  return (
    <div className="space-y-4">
      <div aria-hidden className={CONTROLS}>
        <Skeleton className={cn("h-10 rounded-[20px]", TABS)} />
        <div className={cn("flex gap-2 py-2", CHIPS)}>
          <Skeleton className="h-8 w-26 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
      <div className={PANES}>
        <div aria-hidden className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-[5.125rem] rounded-[20px] bg-card" />
            <Skeleton className="ml-4 h-4 w-44" />
          </div>
          {/* The chart is taller where it has the width for it. */}
          <div className="@container">
            <Skeleton className="h-[21.2rem] rounded-[20px] bg-card @min-[38.5rem]:h-[24.2rem]" />
          </div>
        </div>
        <div className="space-y-2">
          <div aria-hidden className="flex h-6 items-center px-4">
            <Skeleton className="h-4 w-28" />
          </div>
          <ListSkeleton rows={6} />
        </div>
      </div>
    </div>
  )
}
