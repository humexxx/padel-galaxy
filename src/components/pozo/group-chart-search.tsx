import * as React from "react"

import { CheckIcon, SearchIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Monogram } from "@/components/ui/monogram"
import { ResponsiveCombo } from "@/components/ui/responsive-combo"
import { normalizeName } from "@/lib/players"
import type { Player } from "@/lib/pozo/types"

type Props = {
  players: Player[]
  shown: (id: string) => boolean
  onToggle: (id: string) => void
}

/** Finds anyone in the group to add their line. It stays open, since
 *  comparing takes more than one. */
export function GroupChartSearch({ players, shown, onToggle }: Props) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  const sorted = React.useMemo(
    () => [...players].sort((a, b) => a.name.localeCompare(b.name, "es")),
    [players],
  )
  const query = normalizeName(search)
  const matches = sorted.filter((p) => normalizeName(p.name).includes(query))

  return (
    <ResponsiveCombo
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
      title="Jugadores en el gráfico"
      popoverClassName="w-80"
      trigger={
        <Button variant="ghost" size="icon" aria-label="Buscar jugador" className="-mt-2 -mr-2">
          <SearchIcon />
        </Button>
      }
    >
      <Command shouldFilter={false}>
        <CommandInput placeholder="Buscar jugador" value={search} onValueChange={setSearch} />
        <CommandList>
          <CommandEmpty>Ningún jugador coincide</CommandEmpty>
          <CommandGroup>
            {matches.map((p) => (
              <CommandItem
                key={p.id}
                value={p.id}
                onSelect={() => onToggle(p.id)}
                aria-checked={shown(p.id)}
              >
                <Monogram name={p.name} className="size-8 text-sm" />
                <span className="truncate">{p.name}</span>
                {shown(p.id) && <CheckIcon className="ml-auto text-primary" />}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </ResponsiveCombo>
  )
}
