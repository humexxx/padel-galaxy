import * as React from "react"

import {
  ArrowDropDownIcon,
  CheckIcon,
  CreateNewFolderIcon,
  FolderIcon,
  FolderOpenIcon,
} from "@/components/icons"
import { FieldOutline } from "@/components/ui/field-outline"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { ResponsiveCombo } from "@/components/ui/responsive-combo"
import { findGroupByName, type GroupRecord } from "@/lib/groups"
import { normalizeName } from "@/lib/players"
import { cn } from "@/lib/utils"

export type GroupSelection = {
  /** Firestore group id if the user picked an existing record; null while
   *  the user is typing a fresh name not yet persisted. */
  id: string | null
  /** The display name. Source of truth in the form state. */
  name: string
}

type Props = {
  value: GroupSelection
  onChange: (next: GroupSelection) => void
  groups: GroupRecord[]
  label: string
  supporting?: React.ReactNode
  disabled?: boolean
}

/** A field that holds a group, no group, or the name of one to create. */
export function GroupCombobox({ value, onChange, groups, label, supporting, disabled }: Props) {
  const valueId = React.useId()
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const query = normalizeName(search)

  const filtered = React.useMemo(
    () => (query ? groups.filter((g) => g.nameLower.includes(query)) : groups),
    [groups, query],
  )
  const canCreate = query.length > 0 && !findGroupByName(groups, search)

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setSearch("")
  }

  function pick(next: GroupSelection) {
    onChange(next)
    handleOpenChange(false)
  }

  return (
    <FieldOutline label={label} supporting={supporting} disabled={disabled}>
      <ResponsiveCombo
        open={open}
        onOpenChange={handleOpenChange}
        title={label}
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-label={label}
            aria-describedby={valueId}
            className="peer flex size-full min-w-0 items-center gap-3 rounded-lg pr-3 pl-4 text-left text-base outline-none disabled:opacity-40"
          >
            <span
              id={valueId}
              className={cn("min-w-0 flex-1 truncate", !value.name && "text-muted-foreground")}
            >
              {value.name || "Sin grupo"}
            </span>
            <ArrowDropDownIcon className="shrink-0 text-muted-foreground" />
          </button>
        }
      >
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder="Buscar o crear…"
          />
          <CommandList>
            <CommandGroup>
              {!query && (
                <CommandItem value="__none__" onSelect={() => pick({ id: null, name: "" })}>
                  <FolderOpenIcon className="text-muted-foreground" />
                  Sin grupo
                  {!value.name && <CheckIcon className="ml-auto text-primary" />}
                </CommandItem>
              )}
              {filtered.map((g) => (
                <CommandItem
                  key={g.id}
                  value={g.id}
                  onSelect={() => pick({ id: g.id, name: g.name })}
                >
                  <FolderIcon className="text-muted-foreground" />
                  <span className="truncate">{g.name}</span>
                  {value.id === g.id && <CheckIcon className="ml-auto text-primary" />}
                </CommandItem>
              ))}
              {canCreate && (
                <CommandItem
                  value="__create__"
                  onSelect={() => pick({ id: null, name: search.trim() })}
                >
                  <CreateNewFolderIcon className="text-muted-foreground" />
                  <span className="truncate">Crear «{search.trim()}»</span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </ResponsiveCombo>
    </FieldOutline>
  )
}
