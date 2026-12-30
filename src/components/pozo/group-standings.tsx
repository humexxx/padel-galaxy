import { Link, useLocation, useNavigate } from "react-router"

import { KeyboardArrowDownIcon, KeyboardArrowUpIcon } from "@/components/icons"
import { MEDALS } from "@/components/pozo/medals"
import { Monogram } from "@/components/ui/monogram"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { GroupAggregate } from "@/lib/group-stats"
import type { StandingsSort } from "@/lib/pozo/standings"
import { cn } from "@/lib/utils"

type Props = {
  /** Already in order. */
  standings: GroupAggregate[]
  /** How many pozos the table adds up. */
  pozos: number
  weekly: boolean
  metric: StandingsSort
  onMetricChange: (metric: StandingsSort) => void
  /** Folds a long table while it isn't expanded, for when more comes under it. */
  foldable: boolean
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
}

const METRICS: { value: StandingsSort; label: string; rule: string }[] = [
  { value: "games", label: "Games", rule: "Manda la suma de games ganados." },
  {
    value: "matchesWon",
    label: "Partidos",
    rule: "Mandan los partidos ganados. Si empatan, la diferencia de games.",
  },
  {
    value: "points",
    label: "Puntos",
    rule: "3 puntos por partido ganado y 1 por empate. Si empatan, la diferencia de games.",
  },
]

type Column = {
  label: string
  title: string
  value: (s: GroupAggregate) => number
}

const POZOS: Column = { label: "Pozos", title: "Pozos jugados", value: (s) => s.pozosPlayed }
const WON: Column = { label: "PG", title: "Partidos ganados", value: (s) => s.matchesWon }
const DIFF: Column = {
  label: "Dif",
  title: "Games a favor menos games en contra",
  value: (s) => s.gamesDiff,
}
const GAMES: Column = { label: "Games", title: "Games ganados", value: (s) => s.gamesWon }
const POINTS: Column = { label: "Pts", title: "Puntos", value: (s) => s.points }

/** The one the table is ordered by goes last, where the eye ends up. The
 *  extra ones only show where the table has the width for them, and Pozos is
 *  the first to go when large text leaves the names without room. */
const COLUMNS: Record<StandingsSort, { column: Column; extra?: boolean }[]> = {
  games: [
    { column: POZOS },
    { column: WON, extra: true },
    { column: POINTS, extra: true },
    { column: DIFF },
    { column: GAMES },
  ],
  matchesWon: [
    { column: POZOS },
    { column: GAMES, extra: true },
    { column: POINTS, extra: true },
    { column: DIFF },
    { column: WON },
  ],
  points: [
    { column: POZOS },
    { column: WON, extra: true },
    { column: GAMES, extra: true },
    { column: DIFF },
    { column: POINTS },
  ],
}

const FOLDED_ROWS = 8
/** Folding just a couple of rows away isn't worth the tap. */
const FOLD_FROM = 11

/** The group's general table: everything each player did in the period. */
export function GroupStandings({
  standings,
  pozos,
  weekly,
  metric,
  onMetricChange,
  foldable,
  expanded,
  onExpandedChange,
}: Props) {
  const navigate = useNavigate()
  // The player's back arrow returns here, to the same table.
  const { pathname, search } = useLocation()
  const from = pathname + search

  const columns = COLUMNS[metric]
  const folds = foldable && standings.length >= FOLD_FROM
  const rows = folds && !expanded ? standings.slice(0, FOLDED_ROWS) : standings

  return (
    <div className="space-y-4">
      <Tabs value={metric} onValueChange={(next: StandingsSort) => onMetricChange(next)}>
        <TabsList variant="connected" aria-label="Ordenar por" className="sm:max-w-sm">
          {METRICS.map((m) => (
            <TabsTrigger key={m.value} value={m.value}>
              {m.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="@container overflow-hidden rounded-[20px] bg-card pt-1">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 pr-0 pl-3 text-center">
                <span className="sr-only">Puesto</span>
              </TableHead>
              <TableHead className="pl-2">Jugador</TableHead>
              {columns.map(({ column, extra }, i) => (
                <TableHead
                  key={column.label}
                  title={column.title}
                  className={cn(
                    "px-1 text-right @lg:px-3",
                    extra && "hidden @lg:table-cell",
                    column === POZOS && "@max-[19rem]:hidden",
                    column === DIFF && "@max-[13rem]:hidden",
                    i === columns.length - 1 && "pr-4 font-semibold text-foreground @lg:pr-4",
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((s, i) => {
              const to = `/jugadores/${s.player.id}`
              return (
                <TableRow
                  key={s.player.id}
                  className="cursor-pointer active:bg-foreground/8"
                  // The name is the link. The rest of the row makes it easier to hit.
                  onClick={(e) => {
                    if ((e.target as Element).closest("a")) return
                    navigate(to, { state: { from } })
                  }}
                >
                  <TableCell className="pr-0 pl-3">
                    <span
                      className={cn(
                        "mx-auto flex size-7 items-center justify-center rounded-full text-sm font-medium tabular-nums",
                        MEDALS[i],
                      )}
                    >
                      {i + 1}
                    </span>
                  </TableCell>
                  {/* The one column that gives way: `max-w-0` leaves it what the
                      figures don't use. A name takes a second line before
                      losing letters, and fits in the row's height. */}
                  <TableCell className="w-full max-w-0 pl-2 whitespace-normal">
                    <Link
                      to={to}
                      state={{ from }}
                      className="flex min-w-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Monogram name={s.player.name} className="size-7 text-sm @max-[19rem]:hidden" />
                      <span className="line-clamp-2 text-[0.9375rem] leading-5 wrap-anywhere">
                        {s.player.name}
                      </span>
                    </Link>
                  </TableCell>
                  {columns.map(({ column, extra }, col) => {
                    const value = column.value(s)
                    return (
                      <TableCell
                        key={column.label}
                        className={cn(
                          "px-1 text-right text-muted-foreground tabular-nums @lg:px-3",
                          extra && "hidden @lg:table-cell",
                          column === POZOS && "@max-[19rem]:hidden",
                          column === DIFF && "@max-[13rem]:hidden",
                          column === DIFF && value > 0 && "text-success",
                          column === DIFF && value < 0 && "text-destructive",
                          col === columns.length - 1 &&
                            "pr-4 text-base font-semibold text-foreground @lg:pr-4",
                        )}
                      >
                        {column === DIFF && value > 0 ? `+${value}` : value}
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        {folds && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => onExpandedChange(!expanded)}
            className="flex h-12 w-full items-center justify-center gap-1 border-t border-border/60 text-sm font-medium text-primary transition-colors outline-none hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-foreground/8 [&_svg]:size-5"
          >
            {expanded ? (
              <>
                Ver menos
                <KeyboardArrowUpIcon />
              </>
            ) : (
              <>
                Ver los {standings.length} jugadores
                <KeyboardArrowDownIcon />
              </>
            )}
          </button>
        )}
      </div>
      <p className="px-4 text-xs text-pretty text-muted-foreground">
        {pozos === 1 ? "Un pozo terminado." : `${pozos} pozos terminados.`}{" "}
        {METRICS.find((m) => m.value === metric)?.rule}
        {weekly && " Si alguien jugó varios pozos en una misma semana, cuenta solo el mejor."}
      </p>
    </div>
  )
}
