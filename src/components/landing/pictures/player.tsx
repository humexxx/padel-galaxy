import { Monogram } from "@/components/ui/monogram"
import { Stat, StatGroup } from "@/components/ui/stat"

/** Games per pozo, and its place in a box of 100 by 100. */
const POINTS = [
  { x: 0, y: 72, date: "2 sept" },
  { x: 20, y: 80, date: "16 sept" },
  { x: 40, y: 48, date: "7 oct" },
  { x: 60, y: 56, date: "28 oct" },
  { x: 80, y: 30, date: "18 nov" },
  { x: 100, y: 12, date: "9 dic" },
]

/** The page of a player: who, the totals and the last pozos. */
export function PlayerPicture() {
  return (
    <div className="mx-auto max-w-md space-y-4 text-foreground">
      <div className="flex items-center gap-4">
        <Monogram name="Vale Núñez" className="size-16 text-3xl" />
        <p className="text-[1.75rem] leading-9">Vale Núñez</p>
      </div>
      <StatGroup>
        <Stat label="Pozos" value="6" />
        <Stat label="Ganados" value="2" />
        <Stat label="Podios" value="4" />
        <Stat label="Promedio" value="2,5°" />
      </StatGroup>
      <div className="rounded-[20px] bg-card p-5 text-card-foreground">
        <p className="leading-11">
          <span className="font-rounded text-[2.25rem]">37</span>{" "}
          <span className="text-base text-muted-foreground">games</span>
        </p>
        <p className="text-base leading-6">Pozo del martes</p>
        <p className="text-sm leading-5 text-muted-foreground">9 dic · 1° de 8</p>
        <div className="relative mx-2 mt-6 h-36">
          {[0, 50, 100].map((top) => (
            <span
              key={top}
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: `${top}%` }}
            />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible text-primary"
          >
            <polyline
              points={POINTS.map(({ x, y }) => `${x},${y}`).join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {POINTS.map(({ x, y }) => (
            <span
              key={x}
              className="absolute size-2 -translate-1/2 rounded-full bg-primary ring-2 ring-card last:size-3.5 last:ring-4 last:ring-secondary"
              style={{ left: `${x}%`, top: `${y}%` }}
            />
          ))}
        </div>
        <div className="mt-4 flex justify-between text-xs text-muted-foreground">
          <span>2 sept</span>
          <span>9 dic</span>
        </div>
      </div>
    </div>
  )
}
