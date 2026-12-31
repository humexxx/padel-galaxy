import { Link } from "react-router"

import { CheckCircleIcon } from "@/components/icons"
import { pozoClock, pozoPending } from "@/components/pozo/pozo-list-status"
import { Progress } from "@/components/ui/progress"
import { useNow } from "@/hooks/use-now"
import type { Pozo } from "@/lib/pozo/types"
import { formatDuration } from "@/lib/time"
import { cn } from "@/lib/utils"

type Props = {
  pozo: Pozo
  /** The viewer runs the pozo. Everyone else just follows it. */
  canEdit: boolean
}

const HOUR = 3_600_000

/**
 * A pozo with its clock running, readable from the other side of the court.
 * It ticks on its own. The card is plain and only its state has colour, so that
 * the one whose time is up stands out among the rest.
 */
export function PozoCard({ pozo, canEdit }: Props) {
  const now = useNow(1000)
  const clock = pozoClock(pozo)
  const remaining = Math.max(0, clock.endsAt - now)
  const timeUp = remaining === 0
  const pending = pozoPending(pozo, canEdit, timeUp)
  const { courts } = pozo.config

  return (
    <article
      className={cn(
        "@container relative flex h-full flex-col rounded-[20px] p-4 text-card-foreground transition-colors duration-500",
        timeUp ? "bg-destructive-tint" : "bg-card",
      )}
    >
      <div className="flex-1">
        <h3 className="line-clamp-2 text-[1.375rem] leading-7 wrap-break-word">
          <Link
            to={`/pozos/${pozo.id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-[20px] after:transition-colors hover:after:bg-current/6 focus-visible:after:ring-2 focus-visible:after:ring-ring active:after:bg-current/12"
          >
            {pozo.name}
          </Link>
        </h3>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          <span className={cn(clock.warmup && !timeUp && "font-medium text-warning")}>{clock.label}</span> ·{" "}
          {timeUp ? "Tiempo terminado" : `${courts} ${courts === 1 ? "cancha" : "canchas"}`}
        </p>
      </div>
      <div className="mt-4 flex items-end justify-between gap-x-4 gap-y-1 @max-[19.5rem]:flex-col @max-[19.5rem]:items-stretch">
        <p
          role="timer"
          aria-label="Tiempo restante"
          className={cn(
            "font-rounded font-medium tabular-nums",
            timeUp && "text-destructive",
            // With hours the figures only fit a narrow card if they're smaller.
            // The padding makes up for it, so the height is always the same.
            remaining >= HOUR ? "pt-3 text-[min(2.75rem,24cqi)] @sm:pt-0 @sm:text-[3.5rem]" : "text-[min(3.5rem,32cqi)]",
            "leading-none @xl:text-7xl",
          )}
        >
          {formatDuration(remaining)}
        </p>
        <p className={cn(
            "relative mb-1 ml-auto text-right text-sm font-medium text-balance",
            pending.ready ? "text-success" : "text-muted-foreground",
          )}
        >
          {/* Out of the flow, so that the card doesn't grow when a round fills up. */}
          {pending.ready && (
            <CheckCircleIcon filled className="absolute right-0 bottom-full mb-0.5" />
          )}
          {pending.label}
        </p>
      </div>
      {clock.durationMs > 0 && (
        <Progress
          aria-hidden
          value={Math.min(100, Math.max(0, 100 - (remaining / clock.durationMs) * 100))}
          className={cn(
            "mt-4",
            timeUp ? "text-destructive" : clock.warmup ? "text-warning" : "text-success",
          )}
        />
      )}
    </article>
  )
}
