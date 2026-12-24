import * as React from "react"
import { Link, useParams } from "react-router"

import { CalendarMonthIcon, FolderIcon, LeaderboardIcon } from "@/components/icons"
import { useListSearch } from "@/components/history/use-list-search"
import { IncompleteNote, LoadProblem } from "@/components/load-problem"
import { PageContainer } from "@/components/page-container"
import { GroupChart } from "@/components/pozo/group-chart"
import { chartStops } from "@/components/pozo/group-chart-data"
import { GroupFilters } from "@/components/pozo/group-filters"
import { GroupStandings } from "@/components/pozo/group-standings"
import { spokenDate } from "@/components/pozo/group-summary"
import {
  defaultPeriod,
  nextPeriodWithPozos,
  periodLabel,
  periodRange,
  useGroupView,
  type GroupPeriod,
} from "@/components/pozo/group-view"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import { useGroupPozos } from "@/hooks/use-group-pozos"
import { useGroup } from "@/hooks/use-groups"
import { useMediaQuery } from "@/hooks/use-media-query"
import { aggregateGroup, typicalPlayersPerPozo } from "@/lib/group-stats"
import type { StandingsSort } from "@/lib/pozo/standings"
import type { Pozo } from "@/lib/pozo/types"

const BACK = "/pozos?ver=grupos"

function groupSubtitle(pozos: Pozo[]): string {
  if (pozos.length === 0) return "Sin pozos todavía"
  const players = `${typicalPlayersPerPozo(pozos)} jugadores`
  if (pozos.length === 1) return `1 pozo · ${players}`
  return `${pozos.length} pozos · ${players} por pozo`
}

export function GrupoDetallePage() {
  const { id = "" } = useParams<{ id: string }>()
  const { group, hydrated: groupHydrated, unavailable } = useGroup(id)
  const { pozos, hydrated: pozosHydrated, incomplete } = useGroupPozos(id)
  const search = useListSearch("/historial", "Buscar por pozo, grupo o jugador")

  if (!groupHydrated || (group && !pozosHydrated)) {
    return (
      <PageContainer>
        <PageHeader title={group?.name ?? "Grupo"} back={BACK} search={search} />
        <GroupSkeleton />
      </PageContainer>
    )
  }

  if (!group && unavailable) {
    return (
      <PageContainer>
        <PageHeader title="Grupo" back={BACK} search={search} />
        <LoadProblem title="No pudimos cargar el grupo" />
      </PageContainer>
    )
  }

  if (!group) {
    return (
      <PageContainer>
        <PageHeader title="Grupo" back={BACK} search={search} />
        <EmptyState
          icon={FolderIcon}
          title="No encontramos este grupo"
          action={
            <Button asChild>
              <Link to={BACK}>Ir a los grupos</Link>
            </Button>
          }
        >
          Puede que lo hayan eliminado o que no tengas acceso.
        </EmptyState>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title={group.name}
        subtitle={incomplete ? undefined : groupSubtitle(pozos)}
        back={BACK}
        search={search}
      />
      {incomplete && pozos.length > 0 && <IncompleteNote />}
      {incomplete && pozos.length === 0 ? (
        <LoadProblem title="No pudimos cargar los pozos" />
      ) : pozos.some((p) => p.status === "finished") ? (
        <GroupStats pozos={pozos} />
      ) : (
        <EmptyState icon={LeaderboardIcon} title="Todavía no hay tabla">
          Aparece cuando termina el primer pozo del grupo.
        </EmptyState>
      )}
    </PageContainer>
  )
}

const COLUMNS = "grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]"

const CHART_SUBTITLE: Record<StandingsSort, string> = {
  games: "Games ganados",
  matchesWon: "Partidos ganados",
  points: "Puntos",
}

function GroupStats({ pozos }: { pozos: Pozo[] }) {
  const [view, setView] = useGroupView()
  const { metric, weekly } = view
  const sideBySide = useMediaQuery("(min-width: 64rem)")
  const period = React.useMemo(() => view.period ?? defaultPeriod(pozos), [view.period, pozos])

  const { aggregate, entries, pozosInRange } = React.useMemo(
    () => aggregateGroup(pozos, periodRange(period), metric, { bestPerWeek: weekly }),
    [pozos, period, metric, weekly],
  )
  const players = React.useMemo(() => aggregate.map((s) => s.player), [aggregate])
  const stops = React.useMemo(() => chartStops(entries, metric, weekly), [entries, metric, weekly])
  const stopName = weekly ? "el mejor pozo de cada semana" : "cada pozo"

  return (
    <div className="space-y-3">
      <GroupFilters
        period={period}
        onPeriodChange={(next) => setView({ period: next })}
        weekly={weekly}
        onWeeklyChange={(next) => setView({ weekly: next })}
      />
      {aggregate.length === 0 ? (
        <EmptyPeriod
          pozos={pozos}
          period={period}
          onPeriodChange={(next) => setView({ period: next })}
        />
      ) : (
        <div className={COLUMNS}>
          <section aria-labelledby="group-table-title">
            <h2 id="group-table-title" className="sr-only">
              Tabla general
            </h2>
            <GroupStandings
              standings={aggregate}
              pozos={pozosInRange}
              weekly={weekly}
              metric={metric}
              onMetricChange={(next) => setView({ metric: next })}
              foldable={!sideBySide}
              expanded={view.expanded}
              onExpandedChange={(next) => setView({ expanded: next })}
            />
          </section>
          <GroupChart
            subtitle={`${CHART_SUBTITLE[metric]} en ${stopName}`}
            stops={stops}
            weekly={weekly}
            players={players}
            slots={view.lines}
            onSlotsChange={(lines) => setView({ lines })}
          />
        </div>
      )}
    </div>
  )
}

function EmptyPeriod({
  pozos,
  period,
  onPeriodChange,
}: {
  pozos: Pozo[]
  period: GroupPeriod
  onPeriodChange: (period: GroupPeriod) => void
}) {
  const next = nextPeriodWithPozos(pozos, period)
  const last = Math.max(
    ...pozos.filter((p) => p.status === "finished").map((p) => p.finishedAt ?? p.createdAt),
  )
  return (
    <EmptyState
      icon={CalendarMonthIcon}
      title={`Ningún pozo terminado ${periodLabel(period).toLowerCase()}`}
      action={
        next && (
          <Button variant="secondary" onClick={() => onPeriodChange(next)}>
            Ver {periodLabel(next).toLowerCase()}
          </Button>
        )
      }
    >
      El último fue {spokenDate(last, Date.now())}.
    </EmptyState>
  )
}

function GroupSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando" className="space-y-3">
      <div className="flex gap-2 py-2">
        <Skeleton className="h-8 w-36 rounded-lg" />
        <Skeleton className="h-8 w-40 rounded-lg" />
      </div>
      <div className={COLUMNS}>
        <div className="space-y-3">
          <Skeleton className="h-10 rounded-[20px] sm:max-w-sm" />
          <div className="rounded-[20px] bg-card pt-11">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex h-13 items-center gap-2 px-3">
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="ml-auto h-4 w-10" />
              </div>
            ))}
          </div>
        </div>
        <div className="h-[29rem] space-y-3 rounded-[20px] bg-card p-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-44" />
          <Skeleton className="mt-6 h-72 rounded-xl" />
        </div>
      </div>
    </div>
  )
}
