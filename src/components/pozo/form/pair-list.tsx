import * as React from "react"

import { PersonAddIcon } from "@/components/icons"
import type { Roster } from "@/components/pozo/form/chosen-players"
import { PlayerChoice } from "@/components/pozo/form/player-choice"
import { RemoveButton, SlotBadge } from "@/components/pozo/form/slot-parts"
import { EMPTY_SLOT, isFilled, pairsOf } from "@/components/pozo/form/slots"
import type { PozoFormState } from "@/components/pozo/form/use-pozo-form"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { Monogram } from "@/components/ui/monogram"
import { cn } from "@/lib/utils"

/** The pairs, two places each. Any place can be filled or changed by tapping
 *  it; the pairs that are still missing are there too. */
export function PairList({ form, roster }: { form: PozoFormState; roster: Roster }) {
  const formed = pairsOf(form.slots)
  const count = Math.max(formed.length, form.places / 2)
  const pickedIds = new Set(form.slots.flatMap((s) => s.id ?? []))

  return (
    <ul className="space-y-2">
      {Array.from({ length: count }, (_, index) => {
        const players = formed[index]?.players ?? [EMPTY_SLOT, EMPTY_SLOT]
        const number = index + 1
        const started = players.some(isFilled)
        return (
          <li
            key={index}
            aria-label={`Pareja ${number}`}
            className="flex items-center rounded-[20px] bg-card text-card-foreground"
          >
            <span
              aria-hidden
              className="w-10 shrink-0 pl-2 text-center text-sm font-medium text-muted-foreground"
            >
              {number}
            </span>
            <div className="min-w-0 flex-1 @xl:grid @xl:grid-cols-2">
              {players.map((slot, i) => (
                <PlayerChoice
                  key={i}
                  value={slot}
                  onChange={(next) => form.setPlayer(2 * index + i, next)}
                  players={roster.players}
                  recentIds={roster.recentIds}
                  excludeIds={pickedIds}
                  ownerId={roster.ownerId}
                  title={`Pareja ${number}`}
                  popoverClassName="w-80"
                  trigger={
                    <PlaceButton
                      label={`Pareja ${number}, jugador ${i + 1}`}
                      player={slot}
                      waiting={started}
                      badge={<SlotBadge slot={slot} repeated={form.repeated} />}
                    />
                  }
                />
              ))}
            </div>
            <span className="w-14 shrink-0">
              {started && (
                <RemoveButton
                  label={`Quitar pareja ${number}`}
                  onClick={() => form.removePair(index)}
                />
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function PlaceButton({
  label,
  player,
  waiting,
  badge,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  label: string
  player: PlayerSelection
  /** The partner is already there. */
  waiting: boolean
  badge: React.ReactNode
}) {
  const valueId = React.useId()
  const filled = isFilled(player)
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={valueId}
      className={cn(
        "flex min-h-14 w-full min-w-0 items-center gap-4 rounded-2xl px-2 text-left text-base transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-foreground/10",
        className,
      )}
      {...props}
    >
      {filled ? (
        <Monogram name={player.name} />
      ) : (
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full",
            waiting ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <PersonAddIcon />
        </span>
      )}
      <span id={valueId} className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            !filled && (waiting ? "font-medium text-primary" : "text-muted-foreground"),
          )}
        >
          {filled ? player.name : waiting ? "Elegir compañero" : "Elegir jugador"}
        </span>{" "}
        {filled && badge}
      </span>
    </button>
  )
}
