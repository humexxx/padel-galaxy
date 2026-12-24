import { capitalize, shortDay } from "@/components/class/agenda-days"
import { clashingClass } from "@/components/class/class-draft"
import { DayCalendar } from "@/components/class/day-calendar"
import { TimePicker } from "@/components/class/time-picker"
import { CloseIcon, WarningIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import {
  dateFromInputValue,
  dateInputValue,
  dayKey,
  formatDayHeading,
  studentsLabel,
  type ClassRecord,
  type SessionDay,
} from "@/lib/classes"
import { cn } from "@/lib/utils"

type Props = {
  days: SessionDay[]
  /** How many days the package takes. */
  sessionCount: number
  /** The class being edited. Its day can be in the past, and still be the one
   *  to go back to. */
  editing?: ClassRecord | null
  /** What is on the agenda already, to see which days and hours are taken. */
  agenda: ClassRecord[]
  /** The calendar's whole new selection. */
  onSelect: (dates: string[]) => void
  onTimeChange: (date: string, time: string, everyDay: boolean) => void
  /** Missing when the day can only be changed for another. */
  onRemove?: (date: string) => void
  /** Whether a time goes for every day unless told otherwise. */
  suggestEveryDay: boolean
  disabled?: boolean
}

/**
 * The days of the package on a calendar, and under it a row per class with
 * its day and its time. The rows still to fill are there from the start, so
 * marking a day never moves the calendar from under the thumb.
 */
export function SessionDays({
  days,
  sessionCount,
  editing,
  agenda,
  onSelect,
  onTimeChange,
  onRemove,
  suggestEveryDay,
  disabled,
}: Props) {
  const today = dateInputValue(Date.now())
  const originalDay = editing && dayKey(editing.startsAt)
  const selected = days.map((d) => dateFromInputValue(d.date))
  const keyOf = (date: Date) => dateInputValue(date.getTime())

  const marks = new Map<string, number>()
  for (const record of agenda) {
    if (record.status === "cancelled" || record.id === editing?.id) continue
    const day = dayKey(record.startsAt)
    marks.set(day, (marks.get(day) ?? 0) + 1)
  }

  return (
    <div className="flex flex-col gap-0.5">
      <div className="rounded-t-[20px] rounded-b-[4px] bg-card px-1 pb-2 sm:px-3 sm:pt-1">
        <DayCalendar
          mode="multiple"
          todayKey={today}
          marks={marks}
          selected={selected}
          onSelect={(dates) => onSelect((dates ?? []).map(keyOf))}
          defaultMonth={selected[0] ?? dateFromInputValue(today)}
          startMonth={dateFromInputValue(originalDay && originalDay < today ? originalDay : today)}
          disabled={
            disabled || ((date) => keyOf(date) < today && keyOf(date) !== originalDay)
          }
        />
      </div>
      <ol className="flex flex-col gap-0.5">
        {Array.from({ length: sessionCount }, (_, i) => {
          const day = days[i]
          return (
            <SessionRow
              key={day?.date ?? `empty-${i}`}
              number={sessionCount > 1 ? i + 1 : undefined}
              day={day}
              clash={day && clashingClass(day, agenda, editing)}
              dayCount={days.length}
              suggestEveryDay={suggestEveryDay}
              onTimeChange={onTimeChange}
              onRemove={onRemove}
              disabled={disabled}
            />
          )
        })}
      </ol>
    </div>
  )
}

function SessionRow({
  number,
  day,
  clash,
  dayCount,
  suggestEveryDay,
  onTimeChange,
  onRemove,
  disabled,
}: Pick<Props, "suggestEveryDay" | "onTimeChange" | "onRemove" | "disabled"> & {
  number?: number
  /** Missing while the day hasn't been marked. */
  day?: SessionDay
  clash?: ClassRecord
  dayCount: number
}) {
  return (
    <li className={cn("rounded-[4px] bg-card pl-4 last:rounded-b-[20px]", onRemove ? "pr-1" : "pr-4")}>
      <div className="flex min-h-14 flex-wrap items-center gap-x-3">
        {number && (
          <span
            aria-hidden
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
              day ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            {number}
          </span>
        )}
        {day ? (
          <>
            <span className="flex-auto text-base leading-10 whitespace-nowrap">
              {capitalize(
                formatDayHeading(dateFromInputValue(day.date).getTime()).replace(",", ""),
              )}
            </span>
            <span className="ml-auto flex items-center gap-1">
              <TimePicker
                dayLabel={shortDay(day.date)}
                value={day.time}
                onChange={(time, everyDay) => onTimeChange(day.date, time, everyDay)}
                dayCount={dayCount}
                suggestEveryDay={suggestEveryDay}
                disabled={disabled}
              />
              {onRemove && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground"
                  aria-label={`Quitar el ${shortDay(day.date)}`}
                  onClick={() => onRemove(day.date)}
                  disabled={disabled}
                >
                  <CloseIcon />
                </Button>
              )}
            </span>
          </>
        ) : (
          <span className="text-base text-muted-foreground">
            {number ? "Tocá un día" : "Tocá el día de la clase"}
          </span>
        )}
      </div>
      {clash && (
        <p className="flex gap-2 pr-3 pb-3 text-sm text-warning">
          <WarningIcon className="size-5 shrink-0" />
          <span>A esa hora tenés clase con {studentsLabel(clash.students)}</span>
        </p>
      )}
    </li>
  )
}
