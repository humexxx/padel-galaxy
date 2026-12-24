import * as React from "react"

import { ArrowDropDownIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { List, SwitchRow } from "@/components/ui/list"
import { ResponsiveCombo } from "@/components/ui/responsive-combo"
import { CLASS_TIME_OPTIONS } from "@/lib/classes"
import { cn } from "@/lib/utils"

const COLUMNS = 4

const PERIODS = [
  { name: "Mañana", until: "12:00" },
  { name: "Tarde", until: "19:00" },
  { name: "Noche", until: "24:00" },
]

type Props = {
  /** The day it is for: "mié 30 dic". */
  dayLabel: string
  value: string
  /** `everyDay`: it goes for the rest of the package too. */
  onChange: (time: string, everyDay: boolean) => void
  /** How many days are marked. With more than one, they can all be set at once. */
  dayCount: number
  /** Whether that is already on when the picker opens. */
  suggestEveryDay: boolean
  disabled?: boolean
}

/** The time of a class: every half hour of the day in view, no scrolling wheel. */
export function TimePicker({
  dayLabel,
  value,
  onChange,
  dayCount,
  suggestEveryDay,
  disabled,
}: Props) {
  const [open, setOpen] = React.useState(false)
  return (
    <ResponsiveCombo
      open={open}
      onOpenChange={setOpen}
      title={`Hora del ${dayLabel}`}
      popoverClassName="w-80"
      trigger={
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          aria-label={`Hora de la clase del ${dayLabel}: ${value}`}
          className="gap-0.5 pr-2 pl-4 text-base tabular-nums has-[>svg:last-child]:pr-2"
        >
          {value}
          <ArrowDropDownIcon />
        </Button>
      }
    >
      <TimeGrid
        value={value}
        dayCount={dayCount}
        suggestEveryDay={suggestEveryDay}
        onPick={(time, everyDay) => {
          setOpen(false)
          onChange(time, everyDay)
        }}
      />
    </ResponsiveCombo>
  )
}

function TimeGrid({
  value,
  dayCount,
  suggestEveryDay,
  onPick,
}: Pick<Props, "value" | "dayCount" | "suggestEveryDay"> & { onPick: Props["onChange"] }) {
  const [everyDay, setEveryDay] = React.useState(suggestEveryDay)
  const selectedRef = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest" })
    selectedRef.current?.focus({ preventScroll: true })
  }, [])

  // An old class can start off the half hour. Its time stays on the list.
  const times = CLASS_TIME_OPTIONS.includes(value)
    ? CLASS_TIME_OPTIONS
    : [...CLASS_TIME_OPTIONS, value].sort()

  function moveFocus(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[e.key]
    if (!step) return
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-time]")]
    const from = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (from < 0) return
    e.preventDefault()
    buttons[Math.min(buttons.length - 1, Math.max(0, from + step))].focus()
  }

  return (
    <div
      onKeyDown={moveFocus}
      className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2 pt-2 pb-6 sm:max-h-(--available-height) sm:p-4"
    >
      {dayCount > 1 && (
        <List>
          <SwitchRow
            title={`Usar en los ${dayCount} días`}
            checked={everyDay}
            onCheckedChange={setEveryDay}
          />
        </List>
      )}
      {PERIODS.map(({ name, until }, i) => {
        const from = PERIODS[i - 1]?.until ?? ""
        return (
          <div key={name} role="group" aria-label={name} className="space-y-2">
            <p aria-hidden className="px-2 text-sm font-medium text-muted-foreground">
              {name}
            </p>
            <div className="grid grid-cols-4 gap-2">
              {times
                .filter((time) => time >= from && time < until)
                .map((time) => (
                  <button
                    key={time}
                    ref={time === value ? selectedRef : undefined}
                    type="button"
                    data-time={time}
                    aria-pressed={time === value}
                    onClick={() => onPick(time, dayCount > 1 && everyDay)}
                    className={cn(
                      "h-12 scroll-my-24 rounded-xl text-base tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:h-10 sm:text-sm pointer-coarse:h-12",
                      time === value
                        ? "bg-primary font-medium text-primary-foreground focus-visible:ring-primary-foreground"
                        : "bg-card hover:bg-secondary/60 active:bg-secondary sm:bg-muted",
                    )}
                  >
                    {time}
                  </button>
                ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
