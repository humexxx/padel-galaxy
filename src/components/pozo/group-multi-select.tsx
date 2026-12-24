import * as React from "react"
import { Checkbox } from "@base-ui/react/checkbox"

import { ArrowDropDownIcon, CheckIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { FilterChip, InputChip } from "@/components/ui/chip"
import { List } from "@/components/ui/list"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SearchField } from "@/components/ui/search-field"
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-media-query"
import type { GroupRecord } from "@/lib/groups"
import { normalizeName } from "@/lib/players"
import { cn } from "@/lib/utils"

/** From here on, typing is faster than going over the list. */
const SEARCH_FROM = 9

type Props = {
  /** All groups the user can pick from. */
  groups: GroupRecord[]
  /** Currently selected group ids. Empty = "all" (no filter). */
  value: ReadonlySet<string>
  onChange: (next: ReadonlySet<string>) => void
}

/**
 * A filter by group, for a `ChipRow`. Several can be on at once: the list
 * stays open while they are ticked, and from two up each one gets a chip of
 * its own to take it off. None selected means all of them.
 */
export function GroupMultiSelect({ groups, value, onChange }: Props) {
  const isMobile = useIsMobile()
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const searchable = groups.length >= SEARCH_FROM

  const selected = React.useMemo(() => groups.filter((g) => value.has(g.id)), [groups, value])
  const filtered = React.useMemo(() => {
    const q = normalizeName(search)
    return q ? groups.filter((g) => g.nameLower.includes(q)) : groups
  }, [groups, search])

  function toggle(id: string) {
    const next = new Set(value)
    if (!next.delete(id)) next.add(id)
    onChange(next)
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setSearch("")
  }

  const trigger = (
    <FilterChip
      selected={selected.length > 0}
      aria-pressed={undefined}
      aria-label={selected.length === 1 ? `Grupo: ${selected[0].name}` : undefined}
      className="pr-2"
    >
      <span className="max-w-40 truncate">
        {selected.length === 0
          ? "Grupo"
          : selected.length === 1
            ? selected[0].name
            : `${selected.length} grupos`}
      </span>
      <ArrowDropDownIcon />
    </FilterChip>
  )
  const searchField = searchable && (
    <SearchField
      placeholder="Buscar grupo…"
      value={search}
      onChange={(e) => setSearch(e.target.value)}
      onClear={() => setSearch("")}
    />
  )
  const list =
    filtered.length > 0 ? (
      <List aria-label="Grupos" className="sm:gap-0">
        {filtered.map((g) => (
          <GroupRow
            key={g.id}
            name={g.name}
            checked={value.has(g.id)}
            onToggle={() => toggle(g.id)}
          />
        ))}
      </List>
    ) : (
      <p className="px-4 py-3 text-muted-foreground">Ningún grupo coincide</p>
    )
  const buttons = (
    <>
      <Button
        variant="ghost"
        className={cn("text-primary", value.size === 0 && "invisible")}
        onClick={() => {
          onChange(new Set())
          handleOpenChange(false)
        }}
      >
        Borrar selección
      </Button>
      <Button variant="secondary" onClick={() => handleOpenChange(false)}>
        Listo
      </Button>
    </>
  )

  return (
    <>
      {isMobile ? (
        <Sheet open={open} onOpenChange={handleOpenChange}>
          <SheetTrigger render={trigger} />
          {/* Searching makes the list shorter. Without a fixed height the
              sheet would shrink under the finger. */}
          <SheetContent
            className={cn(searchable && "h-[calc(100dvh-var(--keyboard,0px)-2.5rem)]")}
          >
            <SheetHeader>
              <SheetTitle>Grupo</SheetTitle>
            </SheetHeader>
            {searchField && <div className="shrink-0 px-4 pb-4">{searchField}</div>}
            <SheetBody className="pb-1">{list}</SheetBody>
            <SheetFooter className="flex-row justify-between">{buttons}</SheetFooter>
          </SheetContent>
        </Sheet>
      ) : (
        <Popover open={open} onOpenChange={handleOpenChange}>
          <PopoverTrigger render={trigger} />
          <PopoverContent align="start" aria-label="Grupo" className="w-80 gap-2 p-2">
            {searchField}
            <div
              className={cn(
                "max-h-72 overflow-y-auto overscroll-contain",
                searchable && "h-72",
              )}
            >
              {list}
            </div>
            <div className="flex justify-between">{buttons}</div>
          </PopoverContent>
        </Popover>
      )}

      {selected.length > 1 &&
        selected.map((g) => (
          <InputChip key={g.id} onRemove={() => toggle(g.id)} removeLabel={`Quitar ${g.name}`}>
            {g.name}
          </InputChip>
        ))}
    </>
  )
}

function GroupRow({
  name,
  checked,
  onToggle,
}: {
  name: string
  checked: boolean
  onToggle: () => void
}) {
  const id = React.useId()
  return (
    <li className="rounded-[4px] bg-card text-card-foreground first:rounded-t-[20px] last:rounded-b-[20px] sm:rounded-lg! sm:bg-transparent">
      <label className="flex min-h-14 cursor-pointer items-center gap-4 rounded-[inherit] px-4 transition-colors hover:bg-foreground/5 active:bg-foreground/10 sm:min-h-12 sm:px-3 sm:pointer-fine:min-h-10">
        <Checkbox.Root
          checked={checked}
          onCheckedChange={onToggle}
          aria-labelledby={id}
          className="flex size-[1.125rem] shrink-0 items-center justify-center rounded-[3px] border-2 border-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground"
        >
          <Checkbox.Indicator>
            <CheckIcon className="size-4" />
          </Checkbox.Indicator>
        </Checkbox.Root>
        <span id={id} className="min-w-0 flex-1 truncate text-base sm:text-sm">
          {name}
        </span>
      </label>
    </li>
  )
}
