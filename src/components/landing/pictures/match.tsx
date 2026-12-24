import { CheckIcon } from "@/components/icons"
import type { SampleMatch } from "@/components/landing/sample-pozo"
import { Monogram } from "@/components/ui/monogram"
import { cn } from "@/lib/utils"

type Props = {
  match: SampleMatch
  /** How many of the two scores are in. */
  entered?: 0 | 1 | 2
  /** The next one is being typed. */
  typing?: boolean
  saved?: boolean
}

/** One court and its result, as the app draws them. */
export function MatchPicture({ match, entered = 2, typing, saved }: Props) {
  const [a, b] = match.games
  return (
    <div className="rounded-[20px] bg-card px-4 pt-3 pb-3 text-card-foreground">
      <div className="flex h-6 items-center justify-between text-sm font-medium text-muted-foreground">
        Cancha {match.court}
        {saved && (
          <span className="flex items-center gap-1 text-xs text-success">
            <CheckIcon className="size-3.5" />
            Guardado
          </span>
        )}
      </div>
      {match.teams.map((names, team) => {
        const won = entered === 2 && (team === 0 ? a > b : b > a)
        const lost = entered === 2 && a !== b && !won
        return (
          <div key={team} className="flex items-center gap-3 py-1.5">
            <PairPicture names={names} />
            <div
              className={cn(
                "min-w-0 flex-1 text-[0.9375rem] leading-5",
                won && "font-semibold",
                lost && "text-muted-foreground",
              )}
            >
              {names.map((name) => (
                <p key={name} className="truncate">
                  {name}
                </p>
              ))}
            </div>
            <span
              className={cn(
                "flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl bg-muted text-2xl tabular-nums",
                won && "bg-secondary font-medium text-secondary-foreground",
                typing && team === entered && "bg-card ring-2 ring-primary ring-inset",
              )}
            >
              {team < entered ? match.games[team] : <Empty typing={typing && team === entered} />}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Empty({ typing }: { typing?: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full",
        typing ? "h-7 w-0.5 bg-primary" : "h-0.5 w-3 bg-muted-foreground/50",
      )}
    />
  )
}

export function PairPicture({ names, className }: { names: string[]; className?: string }) {
  return (
    <span className="flex shrink-0 -space-x-2">
      {names.map((name) => (
        <Monogram
          key={name}
          name={name}
          className={cn("size-8 text-sm ring-2 ring-card", className)}
        />
      ))}
    </span>
  )
}
