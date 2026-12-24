import { ArrowBackIcon, MoreVertIcon } from "@/components/icons"
import { ClockPicture } from "@/components/landing/pictures/clock"
import { MatchPicture } from "@/components/landing/pictures/match"
import { Phone } from "@/components/landing/pictures/phone"
import { ROUND } from "@/components/landing/sample-pozo"
import { cn } from "@/lib/utils"

/** How a result goes in, and when. The last one is how it stays. */
const ENTRY = [
  { at: 0, entered: 0, typing: true },
  { at: 1400, entered: 1, typing: true },
  { at: 2200, entered: 2, saved: true },
  { at: 3800, entered: 2 },
] as const

/** The screen that is open while people play. */
export function LivePozoPicture({ className }: { className?: string }) {
  return (
    <Phone className={className}>
      <div className="flex h-16 shrink-0 items-center gap-3 px-4">
        <ArrowBackIcon />
        <div className="flex-1">
          <p className="text-[1.375rem] leading-7">Pozo del martes</p>
          <p className="text-xs leading-4 text-muted-foreground">8 jugadores · 2 canchas</p>
        </div>
        <MoreVertIcon />
      </div>
      <div className="px-4 pt-2">
        <ClockPicture className="rounded-[28px] bg-success-container px-5 pt-2 pb-4 text-success-container-foreground" />
        <div className="mt-4 grid h-12 grid-cols-2 items-center border-b text-center text-sm font-medium">
          <p className="relative flex h-full items-center justify-center text-primary">
            Partidos
            <span className="absolute bottom-0 h-[3px] w-12 rounded-t-full bg-primary" />
          </p>
          <p>Posiciones</p>
        </div>
        <div className="flex gap-1 py-3">
          {[1, 2, 3, 4, 5, 6, 7].map((round) => (
            <span
              key={round}
              className={cn(
                "flex size-10 items-center justify-center rounded-full text-sm font-medium tabular-nums",
                round < 3 && "bg-muted",
                round === 3 && "bg-primary text-primary-foreground",
                round > 3 && "text-muted-foreground/50",
              )}
            >
              {round}
            </span>
          ))}
        </div>
        <div className="space-y-2">
          <div className="grid *:[grid-area:1/1]">
            {ENTRY.map(({ at, ...step }) => (
              <div key={at} data-frame style={{ animationDelay: `${at}ms` }}>
                <MatchPicture match={ROUND[0]} {...step} />
              </div>
            ))}
          </div>
          <MatchPicture match={ROUND[1]} />
        </div>
      </div>
    </Phone>
  )
}
