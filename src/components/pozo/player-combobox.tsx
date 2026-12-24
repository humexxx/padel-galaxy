import * as React from "react"

import { ArrowDropDownIcon, PersonAddIcon } from "@/components/icons"
import { FieldOutline } from "@/components/ui/field-outline"
import { PlayerChoice } from "@/components/pozo/form/player-choice"
import { Badge } from "@/components/ui/badge"
import { Monogram } from "@/components/ui/monogram"
import type { PlayerRecord } from "@/lib/players"
import { cn } from "@/lib/utils"

export type PlayerSelection = {
  /** Firestore player id if the user picked an existing record; null while
   *  the user is typing a fresh name that hasn't been persisted yet. */
  id: string | null
  /** The display name. Source of truth in the form state. */
  name: string
}

type Props = {
  value: PlayerSelection
  onChange: (next: PlayerSelection) => void
  /** All players the current user is allowed to see. For admins this is
   *  the whole platform roster; for regular users, just their own. */
  players: PlayerRecord[]
  /** Players from past pozos, the latest first. They open the list, so an
   *  admin with the whole platform's roster finds the regulars at once. */
  recentIds?: ReadonlySet<string>
  /** Players picked elsewhere in the same form: they aren't offered, so
   *  nobody is picked twice. */
  excludeIds?: ReadonlySet<string>
  placeholder?: string
  /** When set, "Crear" stays available unless the typed name matches one
   *  of THIS owner's players — a namesake in another organizer's roster
   *  is a different person. */
  ownerId?: string
  /** Names the field: "Jugador 1". */
  label?: string
  /** What is wrong with it. */
  error?: string
  disabled?: boolean
}

/** A field that holds one player, from the roster or created by typing. */
export function PlayerCombobox({
  value,
  onChange,
  players,
  recentIds,
  excludeIds,
  placeholder = "Buscar o crear…",
  ownerId,
  label,
  error,
  disabled,
}: Props) {
  const valueId = React.useId()
  const helpId = React.useId()
  const name = value.name.trim()

  return (
    <FieldOutline label={label} error={error} helpId={helpId} disabled={disabled}>
      <PlayerChoice
        value={value}
        onChange={onChange}
        players={players}
        recentIds={recentIds}
        excludeIds={excludeIds}
        ownerId={ownerId}
        title={label ?? "Elegir jugador"}
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-label={label}
            aria-describedby={[label && valueId, error && helpId].filter(Boolean).join(" ") || undefined}
            className="peer flex size-full min-w-0 items-center gap-3 rounded-lg pr-3 pl-4 text-left text-base outline-none disabled:opacity-40"
          >
            {name ? (
              <Monogram name={name} className="size-8 text-base" />
            ) : (
              <PersonAddIcon className="mx-1 shrink-0 text-muted-foreground" />
            )}
            <span id={valueId} className="flex min-w-0 flex-1 items-center gap-2">
              <span className={cn("truncate", !name && "text-muted-foreground")}>
                {name || placeholder}
              </span>{" "}
              {name && !value.id && <Badge className="ml-auto">Nuevo</Badge>}
            </span>
            <ArrowDropDownIcon className="shrink-0 text-muted-foreground" />
          </button>
        }
      />
    </FieldOutline>
  )
}
