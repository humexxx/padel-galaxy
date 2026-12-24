import { DayCalendar } from "@/components/class/day-calendar"
import { Button } from "@/components/ui/button"
import { dateFromInputValue, dateInputValue } from "@/lib/classes"

type Props = {
  today: string
  /** The day being read. */
  current: string | null
  /** How many classes each day has. The ones it doesn't have can't be chosen. */
  marks: ReadonlyMap<string, number>
  /** The first and the last day there is anything on. */
  from: string
  to: string
  month: Date
  onMonthChange: (month: Date) => void
  /** Missing when that button is somewhere else. */
  onToday?: () => void
  onSelect: (day: string) => void
}

/** The month next to the agenda: where the classes are, and a way to get there. */
export function MonthCalendar({
  today,
  current,
  marks,
  from,
  to,
  month,
  onMonthChange,
  onToday,
  onSelect,
}: Props) {
  return (
    <div className="relative">
      <DayCalendar
        mode="single"
        todayKey={today}
        marks={marks}
        selected={current ? dateFromInputValue(current) : undefined}
        // Without `onSelect` the picker keeps the selection to itself. Its
        // first argument is empty when the tapped day was the selected one.
        onSelect={(_, tapped) => onSelect(dateInputValue(tapped.getTime()))}
        month={month}
        onMonthChange={onMonthChange}
        startMonth={dateFromInputValue(from)}
        endMonth={dateFromInputValue(to)}
        disabled={(date) => !marks.has(dateInputValue(date.getTime()))}
      />
      {onToday && (
        <Button
          variant="ghost"
          className="absolute top-0 right-20 z-10 px-3 text-primary pointer-coarse:right-24 pointer-coarse:h-12"
          onClick={onToday}
        >
          Hoy
        </Button>
      )}
    </div>
  )
}
