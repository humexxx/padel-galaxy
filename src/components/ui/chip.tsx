import * as React from "react"

import { ArrowDropDownIcon, CheckIcon, CloseIcon, type IconComponent } from "@/components/icons"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { RadioList } from "@/components/ui/list"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

// 32 px tall as Material draws them; the pseudo-element takes the touch
// target to 48 px.
const chipClass =
  "relative inline-flex h-8 shrink-0 items-center gap-2 rounded-lg border px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none select-none after:absolute after:-inset-y-2 after:inset-x-0 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[1.125rem] [&_svg]:shrink-0"
const idleClass =
  "border-input/60 text-muted-foreground hover:bg-foreground/8 active:bg-foreground/12"
const selectedClass =
  "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/85"

/**
 * One line of chips that scrolls sideways, edge to edge, when they don't
 * fit. The negative margin matches the page's side padding.
 */
function ChipRow({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chip-row"
      className={cn(
        "-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 py-2 sm:mx-0 sm:flex-wrap sm:px-0",
        className,
      )}
      {...props}
    />
  )
}

/** On/off filter. Selected, it shows the check instead of its icon. */
function FilterChip({
  selected,
  icon: Icon,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "type"> & {
  selected: boolean
  icon?: IconComponent
}) {
  return (
    <button
      type="button"
      data-slot="chip"
      aria-pressed={selected}
      className={cn(
        chipClass,
        selected ? selectedClass : idleClass,
        (selected || Icon) && "pl-2",
        className,
      )}
      {...props}
    >
      {selected ? <CheckIcon /> : Icon && <Icon />}
      {children}
    </button>
  )
}

type Option = { value: string; label: string }

/**
 * A filter with several values, as in Gmail's or Drive's search: names the
 * filter until one is chosen, then shows the choice. Opens a sheet on
 * phones and a menu elsewhere.
 */
function SelectChip({
  label,
  value,
  options,
  neutral,
  onChange,
  icon: Icon,
}: {
  label: string
  value: string
  options: Option[]
  /** The value that means "no filter". */
  neutral: string
  onChange: (value: string) => void
  icon?: IconComponent
}) {
  const isMobile = useIsMobile()
  const [open, setOpen] = React.useState(false)
  const active = value !== neutral
  const current = options.find((o) => o.value === value)

  const trigger = (
    <button
      type="button"
      data-slot="chip"
      className={cn(chipClass, active ? selectedClass : idleClass, "pr-2", (active || Icon) && "pl-2")}
      aria-label={active ? `${label}: ${current?.label}` : label}
    >
      {active ? <CheckIcon /> : Icon && <Icon />}
      <span className="max-w-40 truncate">{active ? current?.label : label}</span>
      <ArrowDropDownIcon />
    </button>
  )

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger render={trigger} />
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{label}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
            <RadioList
              label={label}
              value={value}
              onChange={(next) => {
                onChange(next)
                setOpen(false)
              }}
              options={options.map((o) => ({ value: o.value, title: o.label }))}
            />
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent className="max-h-[min(20rem,var(--available-height))] w-auto min-w-48">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value} closeOnClick>
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Something already picked (a player, a student), with its × to remove it. */
function InputChip({
  leading,
  onRemove,
  removeLabel,
  className,
  children,
}: {
  leading?: React.ReactNode
  onRemove?: () => void
  removeLabel?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      data-slot="chip"
      className={cn(
        chipClass,
        // Its own touch area would lie over the × and take the taps.
        "border-input/60 text-foreground after:hidden",
        leading && "pl-1",
        onRemove && "pr-1",
        className,
      )}
    >
      {leading}
      <span className="max-w-48 truncate">{children}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel ?? "Quitar"}
          className="relative flex size-6 items-center justify-center rounded-full text-muted-foreground outline-none after:absolute after:-inset-3 hover:bg-foreground/8 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CloseIcon />
        </button>
      )}
    </span>
  )
}

export { ChipRow, FilterChip, SelectChip, InputChip }
