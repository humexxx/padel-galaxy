import * as React from "react"
import { Link, useLocation } from "react-router"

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
import { cn } from "@/lib/utils"
import { rankStandings, type StandingsSort } from "@/lib/pozo/standings"
import type { Match, Player, PlayerStanding } from "@/lib/pozo/types"

type Props = {
  standings: PlayerStanding[]
  matches: Match[]
  defaultSort?: StandingsSort
  /** Controlled sort. When provided, internal state is ignored. */
  sort?: StandingsSort
  /** Called when the user changes the sort. Always fires (controlled or not). */
  onSortChange?: (sort: StandingsSort) => void
  /** Row ids a final already placed, best first (see `finalRoundOrder`). */
  decided?: string[]
}

const SORTS: { value: StandingsSort; label: string; rule: string }[] = [
  { value: "games", label: "Games", rule: "Manda la suma de games ganados." },
  {
    value: "matchesWon",
    label: "Partidos",
    rule: "Mandan los partidos ganados. Si empatan, la diferencia de games y después el cara a cara.",
  },
  {
    value: "points",
    label: "Puntos",
    rule: "3 puntos por partido ganado y 1 por empate. Si empatan, la diferencia de games y después el cara a cara.",
  },
]

type Column = {
  label: string
  title: string
  value: (s: PlayerStanding) => number
  /** Only when the table has the width for it. */
  extra?: boolean
  /** The first to go when large text leaves the names without room. */
  spare?: boolean
}

const PJ: Column = { label: "PJ", title: "Partidos jugados", value: (s) => s.matchesPlayed, spare: true }
const PG: Column = { label: "PG", title: "Partidos ganados", value: (s) => s.matchesWon }
const PE: Column = { label: "PE", title: "Partidos empatados", value: (s) => s.matchesTied, extra: true }
const PP: Column = { label: "PP", title: "Partidos perdidos", value: (s) => s.matchesLost }
const GAMES: Column = { label: "Games", title: "Games ganados", value: (s) => s.gamesWon }
const AGAINST: Column = { label: "Contra", title: "Games en contra", value: (s) => s.gamesLost, extra: true }
const DIFF: Column = { label: "Dif", title: "Games a favor menos games en contra", value: (s) => s.gamesDiff }
const POINTS: Column = { label: "Pts", title: "Puntos", value: (s) => s.points }

/** The one the table is ordered by goes last, where the eye ends up. */
const COLUMNS: Record<StandingsSort, Column[]> = {
  games: [PJ, AGAINST, DIFF, GAMES],
  matchesWon: [PJ, PE, PP, DIFF, PG],
  points: [PJ, PG, PE, DIFF, POINTS],
}

export function StandingsTable({
  standings,
  matches,
  defaultSort = "games",
  sort: controlledSort,
  onSortChange,
  decided,
}: Props) {
  const [internalSort, setInternalSort] = React.useState<StandingsSort>(defaultSort)
  const sort = controlledSort ?? internalSort
  function setSort(next: StandingsSort) {
    if (controlledSort === undefined) setInternalSort(next)
    onSortChange?.(next)
  }

  const sorted = React.useMemo(
    () => rankStandings(standings, sort, matches, decided),
    [standings, sort, matches, decided],
  )

  // Pass current URL as state.from so the player-detail back arrow returns here.
  const location = useLocation()
  const fromPath = location.pathname + location.search

  const columns = COLUMNS[sort]
  const byPairs = standings.some((s) => s.partner)
  const started = standings.some((s) => s.matchesPlayed > 0)

  return (
    <div className="space-y-4">
      <Tabs value={sort} onValueChange={(v) => setSort(v as StandingsSort)}>
        <TabsList variant="connected" aria-label="Ordenar por" className="sm:max-w-sm">
          {SORTS.map((s) => (
            <TabsTrigger key={s.value} value={s.value}>
              {s.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="@container overflow-hidden rounded-[20px] bg-card py-1">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 pr-0 pl-3 text-center">
                <span className="sr-only">Puesto</span>
              </TableHead>
              <TableHead className="pl-2">{byPairs ? "Pareja" : "Jugador"}</TableHead>
              {columns.map((c, i) => (
                <TableHead
                  key={c.label}
                  title={c.title}
                  className={cn(
                    "px-1 text-right @md:px-3",
                    c.extra && "hidden @md:table-cell",
                    c.spare && "@max-[19rem]:hidden",
                    c === DIFF && "@max-[13rem]:hidden",
                    i === columns.length - 1 && "pr-4 font-semibold text-foreground",
                  )}
                >
                  {c.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((s, i) => (
              <TableRow key={s.player.id}>
                <TableCell className="pr-0 pl-3">
                  <span
                    className={cn(
                      "mx-auto flex size-7 items-center justify-center rounded-full text-sm font-medium tabular-nums",
                      started && MEDALS[i],
                    )}
                  >
                    {i + 1}
                  </span>
                </TableCell>
                {/* The one column that gives way: `max-w-0` leaves it what the
                    figures don't use. A name takes a second line before
                    losing letters. */}
                <TableCell className="w-full max-w-0 pl-2 whitespace-normal">
                  <PlayerLink player={s.player} from={fromPath} />
                  {s.partner && <PlayerLink player={s.partner} from={fromPath} />}
                </TableCell>
                {columns.map((c, col) => {
                  const value = c.value(s)
                  return (
                    <TableCell
                      key={c.label}
                      className={cn(
                        "px-1 text-right text-muted-foreground tabular-nums @md:px-3",
                        c.extra && "hidden @md:table-cell",
                        c.spare && "@max-[19rem]:hidden",
                        c === DIFF && "@max-[13rem]:hidden",
                        c === DIFF && value > 0 && "text-success",
                        c === DIFF && value < 0 && "text-destructive",
                        col === columns.length - 1 && "pr-4 text-base font-semibold text-foreground",
                      )}
                    >
                      {c === DIFF && value > 0 ? `+${value}` : value}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="px-4 text-xs text-pretty text-muted-foreground">
        {SORTS.find((s) => s.value === sort)?.rule}
        {decided && decided.length > 0 && " Los primeros puestos los definió la final."}
      </p>
    </div>
  )
}

function PlayerLink({ player, from }: { player: Player; from: string }) {
  return (
    <Link
      to={`/jugadores/${player.id}`}
      state={{ from }}
      className="relative flex min-w-0 items-center gap-2 rounded-lg py-1 outline-none after:absolute after:inset-x-0 after:-inset-y-1.5 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Monogram name={player.name} className="size-7 text-sm @max-[19rem]:hidden" />
      <span className="line-clamp-2 text-[0.9375rem] leading-5 wrap-anywhere">{player.name}</span>
    </Link>
  )
}
