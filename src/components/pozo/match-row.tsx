import type { Match, Player } from "@/lib/pozo/types"
import { cn } from "@/lib/utils"

/** A finished match in one line: pair, score, pair. */
export function MatchRow({
  match,
  playerById,
  label,
}: {
  match: Match
  playerById: Map<string, Player>
  /** What was at stake: "Final". */
  label?: string
}) {
  const { gamesA, gamesB } = match
  const played = gamesA !== null && gamesB !== null
  const name = (id: string) => playerById.get(id)?.name ?? "—"
  const side = (won: boolean, lost: boolean) =>
    cn("min-w-0 flex-1 text-sm leading-4.5", won && "font-semibold", lost && "text-muted-foreground")

  return (
    <li className="rounded-[4px] bg-card px-4 py-2.5 text-card-foreground first:rounded-t-[20px] last:rounded-b-[20px]">
      {label && (
        <p className="pb-1 text-center text-xs font-medium text-muted-foreground">{label}</p>
      )}
      <div className="flex items-center gap-2">
        <span className={side(played && gamesA > gamesB, played && gamesA < gamesB)}>
          <span className="block wrap-break-word">{name(match.teamA.playerA)}</span>
          <span className="mt-1 block wrap-break-word">{name(match.teamA.playerB)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-xl tabular-nums">
          <span className={cn("min-w-6 text-right", played && gamesA < gamesB && "text-muted-foreground")}>
            {gamesA ?? "–"}
          </span>
          <span aria-hidden className="h-px w-2 bg-muted-foreground/60" />
          <span className={cn("min-w-6", played && gamesB < gamesA && "text-muted-foreground")}>
            {gamesB ?? "–"}
          </span>
        </span>
        <span className={cn(side(played && gamesB > gamesA, played && gamesB < gamesA), "text-right")}>
          <span className="block wrap-break-word">{name(match.teamB.playerA)}</span>
          <span className="mt-1 block wrap-break-word">{name(match.teamB.playerB)}</span>
        </span>
      </div>
    </li>
  )
}
