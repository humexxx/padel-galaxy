import * as React from "react"

import { TrophyIcon } from "@/components/icons"
import { scrollBehavior } from "@/lib/motion"
import { cn } from "@/lib/utils"

type Props = {
  total: number
  /** The round in play. The ones after it don't exist yet. */
  current: number
  viewed: number
  finalIndex: number | null
  onSelect: (round: number) => void
}

/**
 * The rounds in one line, like the days at the top of a calendar: which one
 * is on screen, which one is being played, and how many are left.
 */
export function RoundStrip({ total, current, viewed, finalIndex, onSelect }: Props) {
  const listRef = React.useRef<HTMLDivElement>(null)

  const placed = React.useRef(false)
  // Keep the selected round centred. By hand, because scrollIntoView would
  // also move the page.
  React.useEffect(() => {
    const list = listRef.current
    const item = list?.children[viewed] as HTMLElement | undefined
    if (!list || !item) return
    list.scrollTo({
      left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2,
      behavior: placed.current ? scrollBehavior() : "instant",
    })
    placed.current = true
  }, [viewed])

  return (
    <div
      ref={listRef}
      role="group"
      aria-label="Rondas"
      className="relative -mx-4 no-scrollbar flex gap-1 overflow-x-auto px-4 py-1 sm:-mx-1 sm:px-1 lg:-mt-1 lg:mb-2"
    >
      {Array.from({ length: total }, (_, round) => {
        const isFinal = round === finalIndex
        const name = isFinal ? "Final" : `Ronda ${round + 1}`
        const state = round < current ? "completa" : round === current ? "en juego" : "por jugar"
        return (
          <button
            key={round}
            type="button"
            disabled={round > current}
            aria-pressed={round === viewed}
            aria-current={round === current ? "step" : undefined}
            aria-label={`${name}, ${state}`}
            onClick={() => onSelect(round)}
            className={cn(
              "state-layer relative flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-medium tabular-nums transition-colors outline-none after:absolute after:-inset-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:text-muted-foreground/50",
              round === viewed
                ? "bg-secondary text-secondary-foreground"
                : round === current
                  ? "border-2 border-primary text-primary"
                  : round < current && "bg-card text-foreground",
            )}
          >
            {isFinal ? <TrophyIcon className="size-5" /> : round + 1}
          </button>
        )
      })}
    </div>
  )
}
