import * as React from "react"
import { Link } from "react-router"
import { toast } from "sonner"

import { GroupChartPlot } from "@/components/pozo/group-chart-plot"
import {
  fillSlots,
  lineStyle,
  longDate,
  MAX_LINES,
  shortNames,
  toggleSlot,
  type ChartLine,
  type ChartStop,
  type Slots,
} from "@/components/pozo/group-chart-data"
import { GroupChartSearch } from "@/components/pozo/group-chart-search"
import { LineKey } from "@/components/pozo/group-line-key"
import { ChipRow, FilterChip } from "@/components/ui/chip"
import type { Player } from "@/lib/pozo/types"
import { cn } from "@/lib/utils"

type Props = {
  /** What the values are: "Games ganados en cada pozo". */
  subtitle: string
  stops: ChartStop[]
  /** Each stop is a whole week and not one pozo. */
  weekly: boolean
  /** Everyone in the table, in its order. */
  players: Player[]
  /** Null while the user hasn't touched them: then it's the top of the table. */
  slots: Slots | null
  onSlotsChange: (slots: Slots) => void
}

/** Lines that are still easy to follow on a phone. */
const DEFAULT_LINES = 3
/** Players one tap away. The rest are found by name. */
const CHIPS = 8
/** Searching for just a couple more isn't worth it. */
const SEARCH_FROM = 11

/** How each player did pozo after pozo, a line per chosen player. */
export function GroupChart({ subtitle, stops, weekly, players, slots, onSlotsChange }: Props) {
  const names = React.useMemo(() => shortNames(players), [players])

  const top = players.slice(0, DEFAULT_LINES).map((p) => p.id)
  const [defaults, setDefaults] = React.useState<Slots>(top)
  if (defaults.filter(Boolean).length !== top.length || top.some((id) => !defaults.includes(id))) {
    setDefaults(fillSlots(defaults, top))
  }
  const current = slots ?? defaults
  const lines: ChartLine[] = current.flatMap((id, slot) => {
    const name = id !== null && names.get(id)
    return name ? [{ id, name, style: lineStyle(slot) }] : []
  })
  const styles = new Map(lines.map((l) => [l.id, l.style]))

  // Someone found by name gets a chip too, and first, where it's seen. It
  // stays there after taking the line off: a chip doesn't vanish on a tap.
  const quick = players.length >= SEARCH_FROM ? players.slice(0, CHIPS) : players
  const [found, setFound] = React.useState<string[]>([])
  const added = lines.filter((l) => !found.includes(l.id) && !quick.some((p) => p.id === l.id))
  if (added.length > 0) setFound([...added.map((l) => l.id), ...found])
  const chips = [
    ...found.flatMap((id) => players.find((p) => p.id === id) ?? []),
    ...quick.filter((p) => !found.includes(p.id)),
  ]

  const chipRow = React.useRef<HTMLDivElement>(null)

  function toggle(id: string) {
    const next = toggleSlot(current, id, new Set(names.keys()))
    if (next) onSlotsChange(next)
    else toast(`Se comparan hasta ${MAX_LINES} jugadores a la vez`)
  }

  const comparable = stops.length > 1
  const missing = weekly
    ? "Hacen falta pozos en dos semanas distintas para ver cómo viene cada uno."
    : "Hacen falta al menos dos pozos para ver cómo viene cada uno."

  return (
    <section
      aria-labelledby="group-chart-title"
      className="@container rounded-[20px] bg-card px-4 pt-5 pb-3 text-card-foreground"
    >
      <div className="flex items-start justify-between gap-2 pl-1">
        <div className="min-w-0">
          <h2 id="group-chart-title" className="text-lg leading-6">
            Evolución
          </h2>
          <p
            className={cn("text-sm text-muted-foreground", !comparable && "mt-1 mb-2 text-pretty")}
          >
            {comparable ? subtitle : missing}
          </p>
        </div>
        {comparable && players.length >= SEARCH_FROM && (
          <GroupChartSearch
            players={players}
            shown={(id) => styles.has(id)}
            onToggle={(id) => {
              toggle(id)
              if (chipRow.current) chipRow.current.scrollLeft = 0
            }}
          />
        )}
      </div>
      {comparable && (
        <>
          <ChipRow ref={chipRow} role="group" aria-label="Jugadores en el gráfico" className="mt-1">
            {chips.map((p) => {
              const style = styles.get(p.id)
              return (
                <FilterChip
                  key={p.id}
                  selected={style !== undefined}
                  onClick={() => toggle(p.id)}
                  aria-label={p.name}
                  className="gap-1.5 pr-3 pl-2.5 [&>svg]:hidden"
                >
                  <LineKey style={style} />
                  {names.get(p.id)}
                </FilterChip>
              )
            })}
          </ChipRow>
          <Chart label={subtitle} stops={stops} weekly={weekly} lines={lines} />
        </>
      )}
    </section>
  )
}

/**
 * The plot and, over it, the numbers of one of its pozos: the last one until
 * another is tapped. They have a fixed place, so a finger never covers them
 * and they never cover the lines.
 */
function Chart({
  label,
  stops,
  weekly,
  lines,
}: {
  label: string
  stops: ChartStop[]
  weekly: boolean
  lines: ChartLine[]
}) {
  const [selected, setSelected] = React.useState<string | null>(null)
  // A mouse passing by only previews: leaving goes back to the selected one.
  const [hovered, setHovered] = React.useState<string | null>(null)
  const stop =
    stops.find((s) => s.key === hovered) ?? stops.find((s) => s.key === selected) ?? stops.at(-1)!

  return (
    <>
      <div className="mt-2 pl-1">
        <p className="flex items-baseline gap-2">
          {weekly ? (
            <span className="truncate text-base">{stop.title}</span>
          ) : (
            <>
              <Link
                to={`/pozos/${stop.key}`}
                className="relative min-w-0 rounded-sm text-base font-medium text-primary outline-none after:absolute after:inset-x-0 after:-inset-y-3 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="block truncate">{stop.title}</span>
              </Link>
              <span className="shrink-0 text-sm text-muted-foreground">{longDate(stop.date)}</span>
            </>
          )}
        </p>
        <ul className="mt-1 grid min-h-6 grid-cols-[repeat(3,auto)] gap-x-1.5 @xl:grid-cols-[repeat(5,auto)]">
          {lines.map((l) => {
            const value = stop.values.get(l.id)
            return (
              <li key={l.id} className="flex min-w-0 items-center gap-1 text-sm leading-6">
                <LineKey style={l.style} />
                <span className="mr-0.5 truncate text-muted-foreground">{l.name}</span>
                {value === undefined ? (
                  <span title="No jugó" className="min-w-5 shrink-0 text-muted-foreground">
                    <span aria-hidden>–</span>
                    <span className="sr-only">no jugó</span>
                  </span>
                ) : (
                  <span className="min-w-5 shrink-0 text-base font-medium">{value}</span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <GroupChartPlot
        label={label}
        stops={stops}
        current={stops.indexOf(stop)}
        lines={lines}
        onSelect={(index) => {
          setHovered(null)
          setSelected(stops[index].key)
        }}
        onHover={(index) => setHovered(index === null ? null : stops[index].key)}
      />
    </>
  )
}
