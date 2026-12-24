import * as React from "react"
import { DayPicker, type DayButton } from "react-day-picker"
import { es } from "react-day-picker/locale"

import { classCount, dayTitle, monthTitle, weekdayLetter } from "@/components/class/agenda-days"
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons"
import { buttonVariants } from "@/components/ui/button"
import { dateFromInputValue, dateInputValue } from "@/lib/classes"
import { cn } from "@/lib/utils"

type Props = React.ComponentProps<typeof DayPicker> & {
  todayKey: string
  /** How many classes each day has. The ones with any carry a dot. */
  marks: ReadonlyMap<string, number>
}

const keyOf = (date: Date) => dateInputValue(date.getTime())

/** A month with its days in circles, for the agenda and for booking. */
export function DayCalendar({ todayKey, marks, ...props }: Props) {
  const countOn = (date: Date) => marks.get(keyOf(date)) ?? 0
  return (
    <DayPicker
      locale={es}
      today={dateFromInputValue(todayKey)}
      showOutsideDays
      fixedWeeks
      modifiers={{ marked: (date) => countOn(date) > 0 }}
      formatters={{
        formatCaption: (date) => monthTitle(keyOf(date), todayKey),
        formatWeekdayName: (date) => weekdayLetter(keyOf(date)),
      }}
      labels={{
        labelDayButton: (date, modifiers) =>
          [
            modifiers.today && "Hoy",
            dayTitle(keyOf(date)),
            modifiers.marked && classCount(countOn(date)),
            modifiers.selected && "seleccionado",
          ]
            .filter(Boolean)
            .join(", "),
      }}
      components={COMPONENTS}
      classNames={{
        months: "relative",
        month_caption: "flex h-12 items-center pl-3 sm:h-10 pointer-coarse:h-12",
        caption_label: "text-base font-medium select-none sm:text-sm",
        nav: "absolute top-0 right-0 z-10 flex",
        button_previous: NAV_BUTTON,
        button_next: NAV_BUTTON,
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "flex h-8 flex-1 items-center justify-center text-xs font-medium text-muted-foreground select-none",
        week: "flex w-full",
        day: "aspect-square w-full p-0 select-none sm:aspect-auto sm:h-10 sm:pointer-coarse:h-12 sm:pointer-coarse:py-1",
      }}
      {...props}
    />
  )
}

const NAV_BUTTON = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "pointer-coarse:size-12 aria-disabled:opacity-40",
)

function Day({
  day,
  modifiers,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    // It is on screen already. Left to itself, the browser would still move
    // the sheet the calendar is in.
    if (modifiers.focused) ref.current?.focus({ preventScroll: true })
  }, [modifiers.focused])

  return (
    <button
      ref={ref}
      className={cn(
        "relative flex size-full items-center justify-center rounded-full text-base tabular-nums ring-offset-2 ring-offset-card transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:mx-auto sm:w-10 sm:text-sm sm:pointer-coarse:after:absolute sm:pointer-coarse:after:inset-x-0 sm:pointer-coarse:after:-inset-y-1",
        modifiers.selected
          ? "bg-primary font-medium text-primary-foreground"
          : "enabled:hover:bg-foreground/8 enabled:active:bg-foreground/12",
        !modifiers.selected && day.outside && "text-muted-foreground",
        !modifiers.selected && modifiers.today && "font-medium text-primary",
        className,
      )}
      {...props}
    >
      {children}
      {modifiers.marked && <i className="absolute bottom-[12%] size-1 rounded-full bg-current" />}
    </button>
  )
}

// Kept out of the render: components made in it would be other ones every
// time, and each tap would build the whole month again and lose the focus.
const COMPONENTS = {
  Chevron: ({ orientation }: { orientation?: "up" | "down" | "left" | "right" }) =>
    orientation === "left" ? <ChevronLeftIcon /> : <ChevronRightIcon />,
  DayButton: Day,
}
