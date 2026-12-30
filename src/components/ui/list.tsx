import * as React from "react"
import { Link } from "react-router"

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

/**
 * The app's lists, drawn the way Android's Settings and Contacts draw
 * theirs: every row is its own surface, a hair apart from the next, and the
 * group's outer corners are rounder than the rows'. No borders, no table.
 */
function List({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul data-slot="list" className={cn("flex flex-col gap-0.5", className)} {...props} />
  )
}

/** A titled group: a month of pozos, a letter of the roster, a settings topic. */
function ListSection({
  title,
  action,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  title?: React.ReactNode
  /** Sits at the end of the title's line. */
  action?: React.ReactNode
}) {
  const id = React.useId()
  return (
    <section
      data-slot="list-section"
      aria-labelledby={title ? id : undefined}
      className={cn("space-y-2", className)}
      {...props}
    >
      {(title || action) && (
        <div className="flex min-h-6 items-center justify-between gap-2 px-4">
          <h2 id={id} className="text-base leading-6 font-medium">
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

const rowClass =
  "flex min-h-14 items-stretch rounded-[4px] bg-card text-card-foreground first:rounded-t-[20px] last:rounded-b-[20px]"
const twoLines = "min-h-18"
const rowTargetClass =
  "transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-foreground/10"

type ListRowProps = {
  /** A 24 px icon or a 40 px avatar. */
  leading?: React.ReactNode
  title: React.ReactNode
  supporting?: React.ReactNode
  /** Information at the end of the row: a value, a badge, a date. */
  trailing?: React.ReactNode
  /** A control of its own at the end of the row (a switch, a ⋮ menu). Kept
   *  out of the row's link so each one is a separate target. */
  action?: React.ReactNode
  to?: string
  onClick?: () => void
  selected?: boolean
  destructive?: boolean
  disabled?: boolean
  className?: string
  "aria-label"?: string
}

function ListRow({
  leading,
  title,
  supporting,
  trailing,
  action,
  to,
  onClick,
  selected,
  destructive,
  disabled,
  className,
  "aria-label": ariaLabel,
}: ListRowProps) {
  const interactive = to !== undefined || onClick !== undefined
  const main = cn(
    "flex min-w-0 flex-1 items-center gap-4 group-has-data-[slot=stepper]/row:basis-34 rounded-[inherit] py-3 pl-4 text-left outline-none",
    action ? "pr-2" : "pr-4",
    interactive && rowTargetClass,
    disabled && "pointer-events-none opacity-40",
  )
  const content = (
    <>
      {leading && (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center",
            destructive ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {leading}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("line-clamp-2 text-base leading-6 wrap-anywhere", destructive && "text-destructive")}>
          {title}
        </span>
        {supporting && (
          <span className="block text-sm leading-5 text-muted-foreground">{supporting}</span>
        )}
      </span>
      {trailing && (
        <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground tabular-nums">
          {trailing}
        </span>
      )}
    </>
  )
  return (
    <li
      data-slot="list-row"
      className={cn(
        rowClass,
        supporting && twoLines,
        // With large text a stepper leaves no room for the name of what it
        // sets, and goes to a line of its own.
        "group/row has-data-[slot=stepper]:flex-wrap",
        selected && "bg-secondary text-secondary-foreground",
        className,
      )}
    >
      {to !== undefined ? (
        <Link to={to} aria-label={ariaLabel} className={main}>
          {content}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel} className={main}>
          {content}
        </button>
      ) : (
        <div className={main}>{content}</div>
      )}
      {action && <span className="ml-auto flex shrink-0 items-center pr-2 has-data-[slot=stepper]:py-1">{action}</span>}
    </li>
  )
}

type SettingRowProps = {
  leading?: React.ReactNode
  title: React.ReactNode
  supporting?: React.ReactNode
  disabled?: boolean
}

/** An on/off setting. The whole row flips the switch, as in Android's Settings. */
function SwitchRow({
  leading,
  title,
  supporting,
  disabled,
  checked,
  onCheckedChange,
}: SettingRowProps & { checked: boolean; onCheckedChange: (checked: boolean) => void }) {
  const id = React.useId()
  return (
    <li data-slot="list-row" className={cn(rowClass, supporting && twoLines)}>
      <label
        className={cn(
          "flex min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-[inherit] px-4 py-3",
          rowTargetClass,
          disabled && "pointer-events-none opacity-40",
        )}
      >
        {leading && <span className="shrink-0 text-muted-foreground">{leading}</span>}
        <span className="min-w-0 flex-1">
          <span id={id} className="block text-base leading-6">
            {title}
          </span>
          {supporting && (
            <span id={`${id}-help`} className="block text-sm leading-5 text-muted-foreground">
              {supporting}
            </span>
          )}
        </span>
        <Switch
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
          aria-labelledby={id}
          aria-describedby={supporting ? `${id}-help` : undefined}
        />
      </label>
    </li>
  )
}

/** One choice out of a few, all in view. The whole row picks it. */
function RadioList<T extends string>({
  label,
  value,
  onChange,
  options,
  disabled,
  className,
}: {
  /** Names the group for screen readers. */
  label: string
  value: T
  onChange: (value: T) => void
  options: (SettingRowProps & { value: T })[]
  disabled?: boolean
  className?: string
}) {
  const id = React.useId()
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      disabled={disabled}
      data-slot="list"
      className={cn("flex flex-col gap-0.5", className)}
    >
      {options.map((option) => (
        <label
          key={option.value}
          data-slot="list-row"
          className={cn(
            rowClass,
            option.supporting && twoLines,
            rowTargetClass,
            "cursor-pointer items-center gap-4 px-4 py-3 hover:bg-[color-mix(in_srgb,var(--foreground)_5%,var(--card))] active:bg-[color-mix(in_srgb,var(--foreground)_10%,var(--card))]",
            (disabled || option.disabled) && "pointer-events-none opacity-40",
          )}
        >
          <RadioGroupItem
            value={option.value}
            disabled={option.disabled}
            aria-labelledby={`${id}-${option.value}`}
            aria-describedby={option.supporting ? `${id}-${option.value}-help` : undefined}
          />
          <span className="min-w-0 flex-1">
            <span id={`${id}-${option.value}`} className="block text-base leading-6">
              {option.title}
            </span>
            {option.supporting && (
              <span
                id={`${id}-${option.value}-help`}
                className="block text-sm leading-5 text-muted-foreground"
              >
                {option.supporting}
              </span>
            )}
          </span>
          {option.leading && (
            <span className="shrink-0 text-muted-foreground">{option.leading}</span>
          )}
        </label>
      ))}
    </RadioGroup>
  )
}

/** Placeholder rows while a list loads, in the shape of the real ones. */
function ListSkeleton({ rows = 6, avatar = true }: { rows?: number; avatar?: boolean }) {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando">
      <List aria-hidden>
        {Array.from({ length: rows }, (_, i) => (
          <li
            key={i}
            className="flex h-18 items-center gap-4 rounded-[4px] bg-card px-4 first:rounded-t-[20px] last:rounded-b-[20px]"
          >
            {avatar && <Skeleton className="size-10 shrink-0 rounded-full" />}
            <span className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </span>
          </li>
        ))}
      </List>
    </div>
  )
}

export { List, ListSection, ListRow, SwitchRow, RadioList, ListSkeleton }
export type { ListRowProps }
