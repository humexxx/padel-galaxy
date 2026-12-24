import type { PlayerPozoEntry } from "@/lib/group-stats"
import { normalizeName } from "@/lib/players"
import type { StandingsSort } from "@/lib/pozo/standings"
import type { Player } from "@/lib/pozo/types"

const METRIC_KEY = {
  games: "gamesWon",
  matchesWon: "matchesWon",
  points: "points",
} as const satisfies Record<StandingsSort, keyof PlayerPozoEntry>

/** One place on the chart's horizontal axis. */
export type ChartStop = {
  key: string
  date: number
  title: string
  /** What each player who was there got, by player id. */
  values: Map<string, number>
}

function mondayOf(ts: number): number {
  const date = new Date(ts)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return date.getTime()
}

export function longDate(ts: number): string {
  const date = new Date(ts)
  return date.toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== new Date().getFullYear() && { year: "numeric" }),
  })
}

/**
 * The pozos of the period in order, or its weeks when only the best of each
 * counts: there every player may have got theirs in a different pozo.
 */
export function chartStops(
  entries: PlayerPozoEntry[],
  metric: StandingsSort,
  weekly: boolean,
): ChartStop[] {
  const stops = new Map<string, ChartStop>()
  for (const entry of entries) {
    const key = weekly ? entry.weekKey : entry.pozoId
    let stop = stops.get(key)
    if (!stop) {
      const date = weekly ? mondayOf(entry.date) : entry.date
      const title = weekly ? `Semana del ${longDate(date)}` : entry.pozoName
      stop = { key, date, title, values: new Map() }
      stops.set(key, stop)
    }
    stop.values.set(entry.playerId, entry[METRIC_KEY[metric]])
  }
  return [...stops.values()].sort((a, b) => a.date - b.date)
}

/** From zero up in round steps, with at most six of them. */
export function axisTicks(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 50].find((s) => max / s <= 6) ?? 100
  const count = Math.max(1, Math.ceil(max / step))
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}

/** Which stops get their date written: as many as fit, always the last one. */
export function labelledStops(count: number, fit: number): Set<number> {
  const step = fit < 2 ? count : Math.max(1, Math.ceil((count - 1) / (fit - 1)))
  const picked = new Set<number>()
  for (let i = count - 1; i >= 0; i -= step) picked.add(i)
  return picked
}

export type LineStyle = {
  color: string
  stroke: "solid" | "dashed" | "dotted" | "mixed"
  point: "circle" | "diamond"
}

/**
 * Colour isn't enough on its own: orange and green are alike to some eyes, and
 * blue, lilac and cyan to anybody in the dark theme. Two that get that close
 * have a different stroke, or points of a different shape.
 */
const LINE_STYLES: LineStyle[] = [
  { color: "var(--chart-1)", stroke: "solid", point: "circle" },
  { color: "var(--chart-3)", stroke: "solid", point: "circle" },
  { color: "var(--chart-2)", stroke: "solid", point: "diamond" },
  { color: "var(--chart-4)", stroke: "dashed", point: "circle" },
  { color: "var(--chart-5)", stroke: "dotted", point: "circle" },
  { color: "var(--chart-1)", stroke: "mixed", point: "circle" },
  { color: "var(--chart-3)", stroke: "dashed", point: "circle" },
  { color: "var(--chart-2)", stroke: "dotted", point: "diamond" },
]

export const MAX_LINES = LINE_STYLES.length

/** One player on the chart. */
export type ChartLine = { id: string; name: string; style: LineStyle }

export function lineStyle(slot: number): LineStyle {
  return LINE_STYLES[slot % MAX_LINES]
}

/**
 * Whose line has each style, by player id. A free slot is null and not a
 * gap that closes: a colour is a person, so nobody else's changes when
 * someone leaves the chart.
 */
export type Slots = (string | null)[]

/** Puts these players on the chart. Whoever was already there stays put. */
export function fillSlots(previous: Slots, ids: string[]): Slots {
  const slots = previous.map((id) => (id !== null && ids.includes(id) ? id : null))
  for (const id of ids) {
    if (slots.includes(id)) continue
    const free = slots.indexOf(null)
    slots[free === -1 ? slots.length : free] = id
  }
  return slots
}

/**
 * Adds or takes off one player. Null when there's no room left. The chosen
 * ones who didn't play in this period keep their slot, for when the period
 * changes back, unless it's the only one left.
 */
export function toggleSlot(slots: Slots, id: string, present: ReadonlySet<string>): Slots | null {
  if (slots.includes(id)) return slots.map((other) => (other === id ? null : other))
  let free = slots.indexOf(null)
  if (free === -1 && slots.length < MAX_LINES) free = slots.length
  if (free === -1) free = slots.findIndex((other) => other !== null && !present.has(other))
  if (free === -1) return null
  const next = [...slots]
  next[free] = id
  return next
}

/** First names, plus as much of the surname as it takes to tell two apart. */
export function shortNames(players: Player[]): Map<string, string> {
  const forms = players.map(({ id, name }) => {
    const [first, ...rest] = name.trim().split(/\s+/)
    const initial = rest.length > 0 ? `${first} ${rest.at(-1)![0]}.` : first
    return { id, options: [first, initial, name.trim()] }
  })
  const names = new Map<string, string>()
  for (const { id, options } of forms) {
    const unique = options.find(
      (option, i) =>
        !forms.some((f) => f.id !== id && normalizeName(f.options[i]) === normalizeName(option)),
    )
    names.set(id, unique ?? options[2])
  }
  return names
}

/**
 * Moves labels up and down just enough not to touch, keeping their order.
 * The ones that would touch become a block, centred on what they name.
 */
export function spreadLabels(ys: number[], gap: number, top: number, bottom: number): number[] {
  type Block = { labels: number[]; start: number }
  function block(labels: number[]): Block {
    const middle = labels.reduce((sum, i) => sum + ys[i], 0) / labels.length
    const length = (labels.length - 1) * gap
    return { labels, start: Math.max(top, Math.min(bottom - length, middle - length / 2)) }
  }

  const blocks: Block[] = []
  for (const i of ys.map((_, index) => index).sort((a, b) => ys[a] - ys[b])) {
    let last = block([i])
    for (let above = blocks.at(-1); above; above = blocks.at(-1)) {
      if (above.start + above.labels.length * gap <= last.start) break
      blocks.pop()
      last = block([...above.labels, ...last.labels])
    }
    blocks.push(last)
  }

  const placed = [...ys]
  for (const { labels, start } of blocks) {
    labels.forEach((label, i) => (placed[label] = start + i * gap))
  }
  return placed
}
