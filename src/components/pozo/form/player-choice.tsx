import * as React from "react"

import { PlayerSearch } from "@/components/pozo/form/player-search"
import { isFilled } from "@/components/pozo/form/slots"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { ResponsiveCombo } from "@/components/ui/responsive-combo"
import type { PlayerRecord } from "@/lib/players"

type Props = {
  value: PlayerSelection
  onChange: (next: PlayerSelection) => void
  players: PlayerRecord[]
  recentIds?: ReadonlySet<string>
  excludeIds?: ReadonlySet<string>
  ownerId?: string
  /** Heads the sheet on phones. */
  title: string
  /** The button that shows the choice and opens the list. */
  trigger: React.ReactElement<Record<string, unknown>>
  popoverClassName?: string
}

/** One player out of the roster, or a name to create. Choosing closes it. */
export function PlayerChoice({
  value,
  onChange,
  players,
  recentIds,
  excludeIds,
  ownerId,
  title,
  trigger,
  popoverClassName,
}: Props) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")

  // The current choice stays listed even if the caller excludes it too.
  const available = React.useMemo(
    () => players.filter((p) => p.id === value.id || !excludeIds?.has(p.id)),
    [players, excludeIds, value.id],
  )
  const chosen = React.useMemo(() => (isFilled(value) ? [value] : []), [value])

  function handleOpenChange(next: boolean) {
    setOpen(next)
    setQuery("")
  }

  return (
    <ResponsiveCombo
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      trigger={trigger}
      popoverClassName={popoverClassName}
    >
      <PlayerSearch
        query={query}
        onQueryChange={setQuery}
        players={available}
        recentIds={recentIds}
        chosen={chosen}
        ownerId={ownerId}
        // Saving a typed name waits until the form is submitted: until then
        // it travels as `id: null`.
        onChoose={(player) => {
          onChange(player)
          handleOpenChange(false)
        }}
        className="px-2 pt-2 sm:p-3"
        listClassName="sm:max-h-72"
      />
    </ResponsiveCombo>
  )
}
