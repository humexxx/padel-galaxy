import * as React from "react"

import {
  classCount,
  dayNumber,
  dayTitle,
  monthTitle,
  shortMonth,
  weekdayLetter,
} from "@/components/class/agenda-days"
import { scrollBehavior } from "@/lib/motion"
import { cn } from "@/lib/utils"

const MAX_DOTS = 3
/** Weeks to each side of the one in view that have their days drawn. With
 *  years of classes the others are only room to scroll through. */
const NEARBY = 5
const NO_DAYS: string[] = []

type Props = {
  weeks: string[][]
  today: string
  /** The day being read. */
  current: string | null
  /** How many classes each day has. The ones it doesn't have can't be tapped. */
  marks: ReadonlyMap<string, number>
  /** `byKeyboard`: the focus should go along to the day. */
  onSelect: (day: string, byKeyboard: boolean) => void
}

/**
 * The days a week at a time, like the header of Calendar's week. It is a way
 * to move, not a filter: tapping a day goes to it, and it follows the agenda
 * as it scrolls.
 */
export function DateStrip({ weeks, today, current, marks, onSelect }: Props) {
  const pagerRef = React.useRef<HTMLDivElement>(null)
  const placedFrom = React.useRef<string | null>(null)
  const start = weeks[0][0]
  const anchor = current ?? today
  const page = weeks.findIndex((week) => week.includes(anchor))
  const [visible, setVisible] = React.useState(page)

  // Depends on the day and not only on its week, so that after a look at
  // other weeks the strip comes back as soon as the agenda moves. When the
  // weeks themselves change (the classes have just loaded) nothing has moved
  // for the reader, so nothing slides.
  React.useLayoutEffect(() => {
    const pager = pagerRef.current
    if (!pager || page < 0) return
    pager.scrollTo({
      left: page * pager.clientWidth,
      behavior: placedFrom.current === start ? scrollBehavior() : "instant",
    })
    placedFrom.current = start
  }, [anchor, page, start])

  React.useEffect(() => {
    const pager = pagerRef.current
    if (!pager) return
    let width = pager.clientWidth
    const observer = new ResizeObserver(() => {
      if (pager.clientWidth === width) return
      const at = Math.round(pager.scrollLeft / (width || 1))
      width = pager.clientWidth
      pager.scrollTo({ left: at * width, behavior: "instant" })
    })
    observer.observe(pager)
    return () => observer.disconnect()
  }, [])

  function moveFocus(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    const days = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled")]
    const next = days[days.indexOf(document.activeElement as HTMLButtonElement) + step]
    if (!next) return
    e.preventDefault()
    next.focus()
  }

  const shown = weeks[visible]
  return (
    <>
      <p aria-hidden className="px-4 text-xs leading-4 font-medium text-muted-foreground">
        {monthTitle(!shown || shown.includes(anchor) ? anchor : shown[0], today)}
      </p>
      <div
        ref={pagerRef}
        role="group"
        aria-label="Días"
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget
          setVisible(Math.round(scrollLeft / clientWidth))
        }}
        onKeyDown={moveFocus}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {weeks.map((week, i) => (
          <Week
            key={week[0]}
            days={Math.abs(i - visible) <= NEARBY || Math.abs(i - page) <= NEARBY ? week : NO_DAYS}
            hidden={i !== visible}
            today={today}
            current={current !== null && week.includes(current) ? current : null}
            marks={marks}
            onSelect={onSelect}
          />
        ))}
      </div>
    </>
  )
}

const Week = React.memo(function Week({
  days,
  hidden,
  today,
  current,
  marks,
  onSelect,
}: {
  days: string[]
  /** Off to one side. Screen readers and Tab skip it. */
  hidden: boolean
  today: string
  current: string | null
  marks: ReadonlyMap<string, number>
  onSelect: Props["onSelect"]
}) {
  return (
    <div
      aria-hidden={hidden || undefined}
      className="grid w-full shrink-0 snap-start grid-cols-7 px-2"
    >
      {days.map((day) => {
        const count = marks.get(day) ?? 0
        const isToday = day === today
        const number = dayNumber(day)
        // The month takes the place of a weekday where one starts.
        const showMonth = number === 1
        return (
          <button
            key={day}
            type="button"
            disabled={!marks.has(day)}
            tabIndex={day === current ? 0 : -1}
            aria-pressed={day === current}
            aria-current={isToday ? "date" : undefined}
            aria-label={`${dayTitle(day)}, ${count === 0 ? "sin clases" : classCount(count)}`}
            onClick={(e) => onSelect(day, e.detail === 0)}
            className="group flex flex-col items-center gap-1 pt-1 pb-2 text-muted-foreground outline-none"
          >
            <span
              className={cn("text-xs leading-4 font-medium", (isToday || showMonth) && "text-primary")}
            >
              {showMonth ? shortMonth(day) : weekdayLetter(day)}
            </span>
            <span
              className={cn(
                "flex size-10 items-center justify-center rounded-full text-base tabular-nums ring-offset-1 ring-offset-background transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ring",
                day === current
                  ? "bg-primary font-medium text-primary-foreground"
                  : cn(
                      "group-enabled:group-hover:bg-foreground/8 group-enabled:group-active:bg-foreground/12",
                      isToday
                        ? "font-medium text-primary"
                        : "group-enabled:font-medium group-enabled:text-foreground group-disabled:opacity-50",
                    ),
              )}
            >
              {number}
            </span>
            <span className="flex h-1 gap-0.5">
              {Array.from({ length: Math.min(count, MAX_DOTS) }, (_, i) => (
                <span key={i} className="size-1 rounded-full bg-primary" />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
})
