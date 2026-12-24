import * as React from "react"

import { CheckIcon, FolderIcon, FolderOpenIcon } from "@/components/icons"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { useGroups } from "@/hooks/use-groups"
import { normalizeName } from "@/lib/players"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  groupId: string | undefined
  onChange: (groupId: string | undefined) => void
}

/** Moves a pozo to another group, or out of any. */
export function GroupPicker({ open, onOpenChange, groupId, onChange }: Props) {
  const [search, setSearch] = React.useState("")
  const { groups } = useGroups()
  const filtered = React.useMemo(() => {
    const q = normalizeName(search)
    return q ? groups.filter((g) => g.nameLower.includes(q)) : groups
  }, [groups, search])

  function handleOpenChange(next: boolean) {
    onOpenChange(next)
    if (!next) setSearch("")
  }

  function pick(next: string | undefined) {
    handleOpenChange(false)
    if (next !== groupId) onChange(next)
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={handleOpenChange} title="Grupo del pozo">
      <Command shouldFilter={false} className="-mx-2 w-auto bg-transparent p-0">
        <CommandInput value={search} onValueChange={setSearch} placeholder="Buscar grupo…" />
        <CommandList>
          <CommandEmpty>Ningún grupo coincide</CommandEmpty>
          <CommandGroup>
            {!search && (
              <CommandItem value="__none__" onSelect={() => pick(undefined)}>
                <FolderOpenIcon className="text-muted-foreground" />
                Sin grupo
                {!groupId && <CheckIcon className="ml-auto text-primary" />}
              </CommandItem>
            )}
            {filtered.map((g) => (
              <CommandItem key={g.id} value={g.id} onSelect={() => pick(g.id)}>
                <FolderIcon className="text-muted-foreground" />
                <span className="truncate">{g.name}</span>
                {groupId === g.id && <CheckIcon className="ml-auto text-primary" />}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </ResponsiveDialog>
  )
}
