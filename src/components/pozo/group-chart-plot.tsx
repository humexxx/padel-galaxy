import * as React from "react"

import {
  axisTicks,
  labelledStops,
  longDate,
  spreadLabels,
  type ChartLine,
  type ChartStop,
  type LineStyle,
} from "@/components/pozo/group-chart-data"

type Props = {
  /** What is being measured: "Games ganados en cada pozo". */
  label: string
  /** Two at least: one alone isn't a line. */
  stops: ChartStop[]
  /** Index of the stop being read. */
  current: number
  lines: ChartLine[]
  onSelect: (index: number) => void
  /** Null when the mouse leaves. */
  onHover: (index: number | null) => void
}

/** Up to this many lines carry their name at the end. More would pile up. */
const NAMED_LINES = 5
const NAME_HEIGHT = 16
const TOP = 10
const AXIS_HEIGHT = 28

const DASHES = { solid: undefined, dashed: "7 6", dotted: "0.1 6", mixed: "9 6 0.1 6" }

/** The lines. Tap, drag, hover or use the arrow keys to go along the pozos. */
export function GroupChartPlot({ label, stops, current, lines, onSelect, onHover }: Props) {
  const ref = React.useRef<HTMLDivElement>(null)
  const width = useWidth(ref) || 320
  const height = width >= 440 ? 320 : 264
  const last = stops.length - 1

  // The scale takes in everybody, so that it doesn't move as lines come and go.
  const ticks = axisTicks(Math.max(0, ...stops.flatMap((s) => [...s.values.values()])))
  const drawn = lines.map((l) => ({
    ...l,
    points: stops.flatMap((stop, i) => {
      const value = stop.values.get(l.id)
      return value === undefined ? [] : [{ i, value }]
    }),
  }))
  // Only a line that gets to the edge has room for its name.
  const named =
    lines.length <= NAMED_LINES ? drawn.filter((l) => l.points.at(-1)?.i === last) : []

  const nameWidth = Math.min(72, Math.max(0, ...named.map((l) => l.name.length * 6.5 + 4)))
  const left = String(ticks.at(-1)).length * 7 + 10
  const right = width - (named.length > 0 ? nameWidth + 12 : 16)
  const bottom = height - AXIS_HEIGHT
  const xOf = (i: number) => left + 8 + (i / last) * (right - left - 8)
  const yOf = (value: number) => bottom - (value / ticks.at(-1)!) * (bottom - TOP)

  const nameYs = spreadLabels(
    named.map((l) => yOf(l.points.at(-1)!.value)),
    NAME_HEIGHT,
    TOP,
    bottom - NAME_HEIGHT / 2,
  )
  const dates = labelledStops(stops.length, Math.floor((right - left) / 52))
  const severalYears =
    new Date(stops[0].date).getFullYear() !== new Date(stops[last].date).getFullYear()
  const crowded = xOf(1) - xOf(0) < 14

  const picker = useStopPicker({
    current,
    last,
    nearest: (clientX) => {
      const x = clientX - ref.current!.getBoundingClientRect().left
      const index = Math.round(((x - xOf(0)) / (xOf(last) - xOf(0))) * last)
      return Math.min(last, Math.max(0, index))
    },
    onSelect,
    onHover,
  })

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={stops.length}
      aria-valuenow={current + 1}
      aria-valuetext={describe(stops[current], lines)}
      style={{ height }}
      className="relative mt-3 cursor-pointer touch-pan-y rounded-xl outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
      {...picker}
    >
      <svg aria-hidden width={width} height={height} className="absolute inset-0 overflow-visible">
        {ticks.map((tick) => {
          const y = Math.round(yOf(tick)) + 0.5
          return (
            <g key={tick}>
              <line x1={left} x2={right} y1={y} y2={y} className="stroke-border" />
              <text
                x={left - 8}
                y={y}
                dy="0.35em"
                textAnchor="end"
                className="fill-muted-foreground text-xs tabular-nums"
              >
                {tick}
              </text>
            </g>
          )
        })}
        {stops.map(
          (stop, i) =>
            dates.has(i) && (
              <text
                key={stop.key}
                x={xOf(i)}
                y={height - 6}
                textAnchor="middle"
                className="fill-muted-foreground text-xs"
              >
                {new Date(stop.date).toLocaleDateString(
                  "es-AR",
                  severalYears
                    ? { month: "short", year: "2-digit" }
                    : { day: "numeric", month: "short" },
                )}
              </text>
            ),
        )}
        <line
          x1={xOf(current)}
          x2={xOf(current)}
          y1={TOP}
          y2={bottom}
          className="stroke-muted-foreground/50"
        />
        {drawn.map((l) => (
          <g key={l.id} className="animate-in duration-200 fade-in-0 motion-reduce:animate-none">
            <polyline
              points={l.points.map((p) => `${xOf(p.i)},${yOf(p.value)}`).join(" ")}
              fill="none"
              stroke={l.style.color}
              strokeWidth={l.style.stroke === "dotted" ? 3 : 2}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={DASHES[l.style.stroke]}
            />
            {l.points.map(
              (p) =>
                (!crowded || p.i === current || p.i === last) && (
                  <Point
                    key={p.i}
                    x={xOf(p.i)}
                    y={yOf(p.value)}
                    radius={p.i === current ? 7 : 5}
                    style={l.style}
                  />
                ),
            )}
          </g>
        ))}
        {named.map((l, i) => {
          const y = yOf(l.points.at(-1)!.value)
          return (
            Math.abs(nameYs[i] - y) >= NAME_HEIGHT / 2 && (
              <line
                key={l.id}
                x1={right + 7}
                x2={right + 11}
                y1={y}
                y2={nameYs[i]}
                className="stroke-muted-foreground/60"
              />
            )
          )
        })}
      </svg>
      {named.map((l, i) => (
        <span
          key={l.id}
          aria-hidden
          style={{ left: right + 12, top: nameYs[i] - NAME_HEIGHT / 2, width: nameWidth }}
          className="absolute truncate text-xs leading-4"
        >
          {l.name}
        </span>
      ))}
      {lines.length === 0 && (
        <p
          style={{ left, right: width - right, top: TOP, height: bottom - TOP }}
          className="absolute flex items-center justify-center text-center text-sm text-muted-foreground"
        >
          <span className="bg-card px-3 py-1">Elegí un jugador para ver su línea</span>
        </p>
      )}
    </div>
  )
}

function Point({
  x,
  y,
  radius,
  style,
}: {
  x: number
  y: number
  radius: number
  style: LineStyle
}) {
  const look = { fill: style.color, strokeWidth: 2, className: "stroke-card" }
  if (style.point === "circle") return <circle cx={x} cy={y} r={radius} {...look} />
  // As big to the eye as the circle.
  const side = radius * 1.8
  return (
    <rect
      x={x - side / 2}
      y={y - side / 2}
      width={side}
      height={side}
      rx={2}
      transform={`rotate(45 ${x} ${y})`}
      {...look}
    />
  )
}

function describe(stop: ChartStop, lines: ChartLine[]): string {
  const values = lines.map((l) => `${l.name} ${stop.values.get(l.id) ?? "no jugó"}`)
  return [stop.title, longDate(stop.date), ...values].join(", ")
}

/** Goes to a stop with the mouse, a finger or the arrow keys. */
function useStopPicker({
  current,
  last,
  nearest,
  onSelect,
  onHover,
}: {
  current: number
  last: number
  nearest: (clientX: number) => number
  onSelect: (index: number) => void
  onHover: (index: number | null) => void
}): React.ComponentProps<"div"> {
  const touchStart = React.useRef<{ x: number; y: number } | null>(null)
  return {
    onClick: (e) => onSelect(nearest(e.clientX)),
    onPointerDown: (e) => {
      touchStart.current = { x: e.clientX, y: e.clientY }
    },
    onPointerMove: (e) => {
      if (e.pointerType === "mouse") {
        onHover(nearest(e.clientX))
        return
      }
      // The first moves of a vertical swipe get here too, before the browser
      // takes it over to scroll the page.
      const start = touchStart.current
      if (start && Math.abs(e.clientX - start.x) > Math.abs(e.clientY - start.y)) {
        onSelect(nearest(e.clientX))
      }
    },
    onPointerLeave: () => onHover(null),
    onKeyDown: (e) => {
      const next = {
        ArrowLeft: current - 1,
        ArrowDown: current - 1,
        ArrowRight: current + 1,
        ArrowUp: current + 1,
        Home: 0,
        End: last,
      }[e.key]
      if (next === undefined) return
      e.preventDefault()
      onSelect(Math.min(last, Math.max(0, next)))
    },
  }
}

function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return width
}
