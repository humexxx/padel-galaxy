import { CrownIcon } from "@/components/icons"
import { Monogram } from "@/components/ui/monogram"
import { cn } from "@/lib/utils"
import type { PlayerStanding } from "@/lib/pozo/types"

type Props = {
  standings: PlayerStanding[]
}

/** Left to right, as on a real podium. Third steps up first, the winner last. */
const STEPS = [
  { index: 1, height: "h-24 sm:h-28", tone: "bg-silver text-silver-foreground", delay: 150 },
  { index: 0, height: "h-32 sm:h-40", tone: "bg-gold text-gold-foreground", delay: 300 },
  { index: 2, height: "h-16 sm:h-20", tone: "bg-bronze text-bronze-foreground", delay: 0 },
]

export function Podium({ standings }: Props) {
  return (
    <ol className="mx-auto flex w-full max-w-lg items-end justify-center gap-2">
      {STEPS.map(({ index, height, tone, delay }) => {
        const row = standings[index]
        if (!row) return null
        const names = [row.player.name, ...(row.partner ? [row.partner.name] : [])]
        const winner = index === 0
        return (
          <li
            key={index}
            style={{ animationDelay: `${delay}ms` }}
            className="flex min-w-0 flex-1 animate-in flex-col items-center text-center duration-500 ease-[cubic-bezier(0.05,0.7,0.1,1)] fill-mode-both fade-in-0 slide-in-from-bottom-12 motion-reduce:animate-none"
          >
            {winner && <CrownIcon data-slot="crown" filled className="mb-1 size-7 text-amber-500" />}
            <span className="flex -space-x-3">
              {names.map((name) => (
                <Monogram
                  key={name}
                  name={name}
                  className={cn(
                    "ring-2 ring-card",
                    winner ? "size-16 text-3xl" : "size-12 text-xl",
                    names.length > 1 && (winner ? "size-14 text-2xl" : "size-11 text-lg"),
                  )}
                />
              ))}
            </span>
            <span className="mt-2 mb-2 flex w-full flex-col gap-1 text-sm leading-tight font-medium">
              {names.map((name) => (
                <span key={name} className="line-clamp-2 px-0.5 wrap-break-word">
                  {name}
                </span>
              ))}
            </span>
            <span
              className={cn(
                "flex w-full flex-col items-center justify-center rounded-t-2xl",
                height,
                tone,
              )}
            >
              <span className="font-rounded text-3xl leading-none font-medium">
                <span className="sr-only">Puesto </span>
                {index + 1}
              </span>
              <span className="mt-1 text-xs tabular-nums">
                {row.gamesWon} {row.gamesWon === 1 ? "game" : "games"}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
