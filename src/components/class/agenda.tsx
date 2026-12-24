import * as React from "react"

import { dayNumber, dayTitle, monthTitle, shortWeekday } from "@/components/class/agenda-days"
import { ClassEvent } from "@/components/class/class-event"
import { Skeleton } from "@/components/ui/skeleton"
import type { ClassDayGroup, ClassRecord } from "@/lib/classes"
import { cn } from "@/lib/utils"

type Props = {
  groups: ClassDayGroup[]
  today: string
  now: number
  /** What to say on a day of the list that has no classes. */
  emptyDay: string
  /** Something above the agenda already says which month it starts in. */
  monthAbove?: boolean
  onOpen: (record: ClassRecord) => void
  onToggleDone: (record: ClassRecord) => void
}

/**
 * The classes day by day, as Calendar's schedule: the date in a column of
 * its own and the day's classes next to it.
 *
 * `data-day` is how useAgendaScroll finds each day. It takes in the month's
 * heading, so that jumping to the first day of a month shows which one it is.
 */
export const Agenda = React.memo(function Agenda({
  groups,
  today,
  now,
  emptyDay,
  monthAbove,
  onOpen,
  onToggleDone,
}: Props) {
  return groups.map((group, i) => {
    const newMonth = group.key.slice(0, 7) !== groups[i - 1]?.key.slice(0, 7)
    return (
      <div
        key={group.key}
        data-day={group.key}
        className="scroll-mt-(--agenda-inset) pb-5 last:pb-0"
      >
        {newMonth && (
          <h2
            className={cn(
              "truncate",
              !monthAbove && "pt-2.5 pb-3.5 text-[1.375rem] leading-7",
              monthAbove && i === 0 && "sr-only",
              monthAbove && i > 0 && "pb-3 text-sm font-medium text-muted-foreground",
            )}
          >
            {monthTitle(group.key, today)}
          </h2>
        )}
        <section className="flex gap-3">
          <DayHeading day={group.key} isToday={group.key === today} />
          {group.classes.length > 0 ? (
            <ul className="flex min-w-0 flex-1 flex-col gap-2">
              {group.classes.map((record) => (
                <ClassEvent
                  key={record.id}
                  record={record}
                  now={now}
                  onOpen={onOpen}
                  onToggleDone={onToggleDone}
                />
              ))}
            </ul>
          ) : (
            <p className="flex min-h-14 flex-1 items-center text-base text-muted-foreground">
              {emptyDay}
            </p>
          )}
        </section>
      </div>
    )
  })
})

function DayHeading({ day, isToday }: { day: string; isToday: boolean }) {
  return (
    <h3
      tabIndex={-1}
      className="flex w-12 shrink-0 flex-col items-center self-start rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="sr-only">
        {isToday && "Hoy, "}
        {dayTitle(day)}
      </span>
      <span
        aria-hidden
        className={cn(
          "text-xs leading-4 font-medium",
          isToday ? "text-primary" : "text-muted-foreground",
        )}
      >
        {shortWeekday(day)}
      </span>
      <span
        aria-hidden
        className={cn(
          "flex size-10 items-center justify-center rounded-full text-[1.375rem] leading-none font-normal tabular-nums",
          isToday && "bg-primary text-primary-foreground",
        )}
      >
        {dayNumber(day)}
      </span>
    </h3>
  )
}

/** The shape of the first days while they load. */
export function AgendaSkeleton({ monthAbove }: { monthAbove?: boolean }) {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando" className="space-y-5">
      {!monthAbove && <Skeleton className="my-3 h-6 w-28 rounded-full" />}
      {[2, 1, 2].map((events, day) => (
        <div key={day} className="flex gap-3">
          <Skeleton className="mx-1 mt-4 size-10 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            {Array.from({ length: events }, (_, i) => (
              <Skeleton key={i} className="h-17 rounded-2xl" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
