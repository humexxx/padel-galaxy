import * as React from "react"

import { typedPlayer } from "@/components/pozo/form/player-options"
import { PlayerSearch } from "@/components/pozo/form/player-search"
import {
  firstName,
  isFilled,
  isSamePlayer,
  nextSlot,
  pairsOf,
} from "@/components/pozo/form/slots"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { Button } from "@/components/ui/button"
import { InputChip } from "@/components/ui/chip"
import { Monogram } from "@/components/ui/monogram"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { scrollBehavior } from "@/lib/motion"
import type { PlayerRecord } from "@/lib/players"
import { cn } from "@/lib/utils"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The chosen ones so far. By pairs, an empty slot is a partner missing. */
  slots: PlayerSelection[]
  byPairs: boolean
  players: PlayerRecord[]
  loading?: boolean
  recentIds?: ReadonlySet<string>
  ownerId?: string
  onAdd: (player: PlayerSelection) => void
  onRemove: (index: number) => void
  /** "5 de 8 jugadores". */
  progress: string
  /** What is still missing, or how they fit once nobody is. */
  hint: string
  complete: boolean
}

/** With a phone on its side the dialog takes the whole height, from the top
 *  edge, and next to the keyboard there's only room for the field and names. */
const SIDEWAYS = cn(
  "sm:short:top-2 sm:short:h-[calc(100dvh-var(--keyboard,0px)-1rem)] sm:short:max-h-none sm:short:max-w-[min(42rem,100%-2rem)] sm:short:translate-y-0 sm:short:gap-2 sm:short:py-3",
  "sm:short:**:data-[slot=dialog-footer]:pt-0",
  "sm:short:in-data-[keyboard=open]:**:data-[slot=dialog-close]:hidden sm:short:in-data-[keyboard=open]:**:data-[slot=dialog-footer]:hidden sm:short:in-data-[keyboard=open]:**:data-[slot=dialog-header]:sr-only",
)

/** Chooses everyone who plays without leaving the list: each tap adds one or
 *  takes them out. By pairs, every two make a pair. */
export function PlayerPicker({ open, onOpenChange, progress, hint, complete, ...list }: Props) {
  const [query, setQuery] = React.useState("")

  function handleOpenChange(next: boolean) {
    setQuery("")
    onOpenChange(next)
  }

  /** The last name is easily left typed, without choosing it. */
  function finish() {
    const { slots, players, recentIds, ownerId } = list
    const chosen = slots.filter(isFilled)
    const player = typedPlayer({ players, recentIds, chosen, multiple: true, ownerId, query })
    if (player) list.onAdd(player)
    handleOpenChange(false)
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Agregar jugadores"
      tall
      closeButton
      // On most phones the keyboard leaves room for the footer or for the names
      // that were found, not for both.
      className={cn(
        "[container-type:size] sm:h-[min(88dvh,48rem)] in-data-[keyboard=open]:[@container(max-height:26rem)]:**:data-[slot=sheet-footer]:hidden",
        SIDEWAYS,
      )}
      footer={
        <div className="flex w-full items-center gap-4">
          <p aria-live="polite" className="min-w-0 flex-1 text-sm text-muted-foreground">
            <span className="block text-base font-medium text-foreground">{progress}</span>
            {hint}
          </p>
          <Button size="lg" variant={complete ? "default" : "secondary"} onClick={finish}>
            Listo
          </Button>
        </div>
      }
    >
      <PickerList query={query} onQueryChange={setQuery} progress={progress} {...list} />
    </ResponsiveDialog>
  )
}

type ListProps = Omit<Props, "open" | "onOpenChange" | "hint" | "complete"> & {
  query: string
  onQueryChange: (query: string) => void
}

function PickerList({
  query,
  onQueryChange,
  progress,
  slots,
  byPairs,
  players,
  loading,
  recentIds,
  ownerId,
  onAdd,
  onRemove,
}: ListProps) {
  // The slot whose chip is brought into view.
  const [shown, setShown] = React.useState<number | null>(null)
  // The one Enter would have added if they weren't in the list.
  const [already, setAlready] = React.useState<PlayerSelection | null>(null)
  const chosen = React.useMemo(() => slots.filter(isFilled), [slots])

  function choose(player: PlayerSelection, picked: boolean) {
    const index = slots.findIndex((s) => isFilled(s) && isSamePlayer(s, player))
    if (index === -1) {
      setShown(nextSlot(slots, byPairs))
      setAlready(null)
      onAdd(player)
    } else if (picked) {
      remove(index)
    } else {
      setShown(index)
      setAlready(player)
    }
  }

  function remove(index: number) {
    setShown(null)
    setAlready(null)
    onRemove(index)
  }

  return (
    <PlayerSearch
      query={query}
      onQueryChange={(text) => {
        onQueryChange(text)
        if (text) setAlready(null)
      }}
      status={
        already ? (
          `${firstName(already)} ya está`
        ) : (
          <span className="hidden in-data-[keyboard=open]:[@container(max-height:26rem)]:inline">
            {progress}
          </span>
        )
      }
      players={players}
      recentIds={recentIds}
      chosen={chosen}
      multiple
      ownerId={ownerId}
      loading={loading}
      onChoose={choose}
      noteOf={
        byPairs
          ? (player) => {
              const index = slots.findIndex((s) => isFilled(s) && isSamePlayer(s, player))
              return index === -1 ? undefined : `Pareja ${Math.floor(index / 2) + 1}`
            }
          : undefined
      }
      // The dialog's body scrolls and has its own padding. Here only the list
      // scrolls, down to the very edge of the footer.
      className="-mb-4 h-[calc(100%+1rem)] pt-1 sm:-mb-1 sm:h-[calc(100%+0.25rem)] sm:short:grid sm:short:grid-cols-2 sm:short:grid-rows-[auto_minmax(0,1fr)] sm:short:gap-x-4 sm:short:gap-y-2"
      listClassName="-mx-4 px-4 sm:-mx-6 sm:px-6 sm:short:col-span-2"
    >
      <ChosenChips
        slots={slots}
        byPairs={byPairs}
        shown={shown}
        onRemove={remove}
        className={cn(query && "in-data-[keyboard=open]:[@container(max-height:26rem)]:hidden")}
      >
        {byPairs
          ? "De a dos, así se arman las parejas"
          : (loading || players.length > 0) && "Tocá a los que juegan"}
      </ChosenChips>
    </PlayerSearch>
  )
}

/** One line, as tall when it's empty, so that choosing somebody never moves
 *  the list under the finger. */
function ChosenChips({
  slots,
  byPairs,
  shown,
  onRemove,
  className,
  children,
}: {
  slots: PlayerSelection[]
  byPairs: boolean
  shown: number | null
  onRemove: (index: number) => void
  className?: string
  /** Said while nobody is chosen. */
  children: React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (shown === null) return
    const item = byPairs ? Math.floor(shown / 2) : shown
    ref.current
      ?.querySelector(`[data-item="${item}"]`)
      ?.scrollIntoView({ inline: "end", block: "nearest", behavior: scrollBehavior() })
  }, [shown, byPairs, slots])

  const chip = (index: number, className?: string) => (
    <InputChip
      key={index}
      leading={<Monogram name={slots[index].name} className="size-6 text-xs" />}
      onRemove={() => onRemove(index)}
      removeLabel={`Quitar a ${slots[index].name}`}
      className={className}
    >
      {slots[index].name}
    </InputChip>
  )

  return (
    <div
      ref={ref}
      className={cn(
        // Taller than the chips, or their touch areas would be cut off.
        "-mx-4 -my-3 no-scrollbar flex h-14 shrink-0 items-center gap-2 overflow-x-auto px-4 *:shrink-0 *:scroll-mx-4 sm:-mx-6 sm:px-6 sm:*:scroll-mx-6 sm:short:m-0 sm:short:h-12 sm:short:px-0 sm:short:*:scroll-mx-0",
        className,
      )}
    >
      {!slots.some(isFilled) ? (
        <p className="px-4 text-sm text-muted-foreground">{children}</p>
      ) : byPairs ? (
        pairsOf(slots)
          .filter(({ players }) => players.some(isFilled))
          .map(({ index, players }) => (
            <span
              key={index}
              data-item={index}
              role="group"
              aria-label={`Pareja ${index + 1}`}
              className="flex gap-0.5"
            >
              {players.map((player, i) => {
                const joined = i === 0 ? "rounded-r-[2px]" : "rounded-l-[2px]"
                return isFilled(player) ? (
                  chip(2 * index + i, joined)
                ) : (
                  <span
                    key={2 * index + i}
                    className={cn(
                      "flex h-8 items-center rounded-lg bg-muted px-4 text-sm whitespace-nowrap text-muted-foreground",
                      joined,
                    )}
                  >
                    Falta uno
                  </span>
                )
              })}
            </span>
          ))
      ) : (
        slots.map(
          (slot, index) =>
            isFilled(slot) && (
              <span key={index} data-item={index}>
                {chip(index)}
              </span>
            ),
        )
      )}
    </div>
  )
}
