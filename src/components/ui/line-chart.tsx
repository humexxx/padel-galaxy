import * as React from "react"

import { cn } from "@/lib/utils"

export type LineChartPoint = {
  id: string
  value: number
  /** Its place on the horizontal axis: "16 dic". */
  tick: string
  /** The whole point in words, for screen readers. */
  label: string
}

type Props = {
  /** In the order they happened, two at least: one alone isn't a line. */
  points: LineChartPoint[]
  /** What is being measured: "Games por pozo". */
  label: string
  /** For places in a ranking, where 1 goes at the top. */
  ranking?: boolean
  formatValue?: (value: number) => string
  /** The selected point in full, over the plot. The last one to begin with. */
  children: (point: LineChartPoint) => React.ReactNode
}

/**
 * One line over time. There is always a point selected and its details have
 * a fixed place over the plot, instead of a box that floats under the finger
 * pointing at it. Tap, drag, hover or use the arrow keys to move along.
 */
export function LineChart({
  points,
  label,
  ranking = false,
  formatValue = String,
  children,
}: Props) {
  const plotRef = React.useRef<HTMLDivElement>(null)
  const touchStart = React.useRef<{ x: number; y: number } | null>(null)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  // A mouse passing by only previews: leaving goes back to the selected one.
  const [hoveredId, setHoveredId] = React.useState<string | null>(null)

  const last = points.length - 1
  const indexOf = (id: string | null) => points.findIndex((p) => p.id === id)
  const selected = indexOf(selectedId) === -1 ? last : indexOf(selectedId)
  const current = indexOf(hoveredId) === -1 ? selected : indexOf(hoveredId)

  const scale = ranking
    ? rankingScale(points.map((p) => p.value))
    : valueScale(points.map((p) => p.value))
  const x = (index: number) => (last > 0 ? (index / last) * 100 : 50)
  const y = (value: number) => ((value - scale.top) / (scale.bottom - scale.top)) * 100

  function nearest(clientX: number): string {
    const box = plotRef.current!.getBoundingClientRect()
    const index = Math.round(((clientX - box.left) / (box.width || 1)) * last)
    return points[Math.min(last, Math.max(0, index))].id
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (e.pointerType === "mouse" || e.buttons === 0) {
      setHoveredId(nearest(e.clientX))
      return
    }
    // The first moves of a vertical swipe get here too, before the browser
    // takes it over to scroll the page.
    const start = touchStart.current
    if (start && Math.abs(e.clientX - start.x) > Math.abs(e.clientY - start.y)) {
      setSelectedId(nearest(e.clientX))
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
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
    setHoveredId(null)
    setSelectedId(points[Math.min(last, Math.max(0, next))].id)
  }

  const every = Math.max(1, Math.ceil(last / 4))

  return (
    <div data-slot="line-chart" className="@container">
      {children(points[current])}
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={current + 1}
        aria-valuetext={points[current].label}
        onKeyDown={handleKeyDown}
        onClick={(e) => setSelectedId(nearest(e.clientX))}
        onPointerDown={(e) => {
          touchStart.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoveredId(null)}
        className="relative mt-3 h-48 cursor-pointer touch-pan-y rounded-xl outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card @xl:h-60"
      >
        <div className="absolute inset-x-0 top-3 bottom-9">
          {scale.ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2"
              style={{ top: `${y(tick)}%` }}
            >
              <span className="h-px flex-1 bg-border" />
              <span className="w-6 text-right text-xs leading-none text-muted-foreground tabular-nums">
                {formatValue(tick)}
              </span>
            </div>
          ))}

          <div ref={plotRef} className="absolute inset-y-0 right-12 left-4">
            <span
              className="absolute inset-y-0 w-px -translate-x-1/2 bg-primary/50 transition-[left] duration-150 motion-reduce:transition-none"
              style={{ left: `${x(current)}%` }}
            />
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible text-primary"
            >
              <polyline
                points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {points.map((p, i) => (
              <span
                key={p.id}
                className={cn(
                  "absolute size-2 -translate-1/2 rounded-full bg-primary ring-2 ring-card",
                  points.length > 32 ? "hidden" : points.length > 16 && "hidden @md:block",
                )}
                style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }}
              />
            ))}
            <span
              className="absolute size-3.5 -translate-1/2 rounded-full bg-primary ring-4 ring-secondary transition-[left,top] duration-150 motion-reduce:transition-none"
              style={{ left: `${x(current)}%`, top: `${y(points[current].value)}%` }}
            />
            {points.map(
              (p, i) =>
                (last - i) % every === 0 && (
                  <span
                    key={p.id}
                    className="absolute top-full mt-4 -translate-x-1/2 text-xs leading-none whitespace-nowrap text-muted-foreground"
                    style={{ left: `${x(i)}%` }}
                  >
                    {p.tick}
                  </span>
                ),
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

type Scale = { top: number; bottom: number; ticks: number[] }

const STEPS = [1, 2, 5, 10, 15, 20, 25, 50, 100, 200, 500, 1000]

/** Round numbers around the values, five at most. */
export function valueScale(values: number[]): Scale {
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (min === max) {
    min = Math.max(0, min - 1)
    max += 1
  }
  const step =
    STEPS.find((s) => Math.ceil(max / s) - Math.floor(min / s) <= 4) ?? STEPS[STEPS.length - 1]
  const bottom = Math.floor(min / step) * step
  const top = Math.ceil(max / step) * step
  return {
    top,
    bottom,
    ticks: Array.from({ length: (top - bottom) / step + 1 }, (_, i) => bottom + i * step),
  }
}

/** From 1st place, at the top, down to the worst one. Never just the 1st: a
 *  lone winner would leave the axis with no height. */
export function rankingScale(positions: number[]): Scale {
  const bottom = Math.max(2, ...positions)
  const step = Math.ceil((bottom - 1) / 4)
  return {
    top: 1,
    bottom,
    ticks: Array.from({ length: Math.floor((bottom - 1) / step) + 1 }, (_, i) => 1 + i * step),
  }
}
