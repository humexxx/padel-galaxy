import {
  classEndsAt,
  dateFromInputValue,
  dateInputValue,
  dayKey,
  formatTime,
  type ClassDayGroup,
  type ClassRecord,
} from "@/lib/classes"

// Days travel around the agenda as the local "YYYY-MM-DD" keys `dayKey`
// makes: they compare as text and work as ids, map keys and data attributes.

// Made once: a year of agenda formats thousands of dates, and
// `toLocaleDateString` builds a formatter for each.
const formatter = (options: Intl.DateTimeFormatOptions) => {
  const { format } = new Intl.DateTimeFormat("es-AR", options)
  return (day: string) => format(dateFromInputValue(day)).replace(/[.,]/g, "")
}

/** "miércoles". */
const weekday = formatter({ weekday: "long" })
/** "mié". */
export const shortWeekday = formatter({ weekday: "short" })
/** "M". */
export const weekdayLetter = formatter({ weekday: "narrow" })
/** "diciembre". */
const month = formatter({ month: "long" })
const monthAbbreviation = formatter({ month: "short" })
/** "enero de 2027". */
const monthAndYear = formatter({ month: "long", year: "numeric" })
/** "mié 23 dic". */
export const shortDay = formatter({ weekday: "short", day: "numeric", month: "short" })

/** "dic". March isn't "mar": where a weekday goes, that reads as a Tuesday. */
export function shortMonth(day: string): string {
  const name = monthAbbreviation(day)
  return name === "mar" ? "mzo" : name
}

export function dayNumber(day: string): number {
  return Number(day.slice(8))
}

/** How far from today the weeks reach. Years of agenda, and still a class
 *  with a broken date can't add thousands of them. */
const REACH_DAYS = 5 * 365

export function addDays(day: string, count: number): string {
  const date = dateFromInputValue(day)
  date.setDate(date.getDate() + count)
  return dateInputValue(date.getTime())
}

function mondayOf(day: string): string {
  const weekday = dateFromInputValue(day).getDay()
  return addDays(day, -((weekday + 6) % 7))
}

/** The whole weeks, Monday first, that take in both days. */
export function weeksBetween(from: string, to: string): string[][] {
  const weeks: string[][] = []
  for (let monday = mondayOf(from); monday <= to; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)))
  }
  return weeks
}

/** Every week from the first class to the last one, today's included. */
export function agendaWeeks(records: ClassRecord[], today: string): string[][] {
  const oldest = addDays(today, -REACH_DAYS)
  const latest = addDays(today, REACH_DAYS)
  let from = today
  let to = today
  for (const record of records) {
    const day = dayKey(record.startsAt)
    if (day < from && day >= oldest) from = day
    if (day > to && day <= latest) to = day
  }
  return weeksBetween(from, to)
}

/**
 * How many classes there are behind each day. A day can have some in both
 * lists (one already taught this morning, another tonight); what counts is
 * what tapping it shows, and that is the list on screen when it has any.
 */
export function dayMarks(
  onScreen: ClassDayGroup[],
  otherList: ClassDayGroup[],
): ReadonlyMap<string, number> {
  return new Map([...otherList, ...onScreen].map((group) => [group.key, group.classes.length]))
}

/** Where a month forward and one back lead: to the nearest one with classes on
 *  each side, at the day its list starts with. */
export function monthSteps(
  day: string,
  onScreen: ClassDayGroup[],
  otherList: ClassDayGroup[],
): { previous?: string; next?: string } {
  const startOf = new Map<string, string>()
  for (const { key } of [...onScreen, ...otherList]) {
    const month = key.slice(0, 7)
    if (!startOf.has(month)) startOf.set(month, key)
  }
  const current = day.slice(0, 7)
  const starts = [...startOf].sort(([a], [b]) => a.localeCompare(b))
  return {
    previous: starts.filter(([month]) => month < current).pop()?.[1],
    next: starts.find(([month]) => month > current)?.[1],
  }
}

export type AgendaTab = "proximas" | "pasadas"

export type ClassState = "upcoming" | "live" | "unmarked" | "done" | "cancelled"

/** `unmarked`: it is over and nobody has said yet whether it was taught. */
export function classState(record: ClassRecord, now: number): ClassState {
  if (record.status !== "scheduled") return record.status
  if (record.startsAt > now) return "upcoming"
  return classEndsAt(record) > now ? "live" : "unmarked"
}

export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("es") + text.slice(1)
}

/** What is left of a class's package, itself included. It can be fewer than
 *  it was booked with: each class can be deleted on its own. */
export function packageOf(record: ClassRecord, classes: ClassRecord[]): ClassRecord[] {
  if (record.sessionCount === 1) return [record]
  return classes.filter((c) => c.packageId === record.packageId)
}

/** "Diciembre", or "Enero de 2027" when it belongs to another year. */
export function monthTitle(day: string, today: string): string {
  const sameYear = day.slice(0, 4) === today.slice(0, 4)
  return capitalize(sameYear ? month(day) : monthAndYear(day))
}

/** "Miércoles 23 de diciembre". */
export function dayTitle(day: string): string {
  return capitalize(`${weekday(day)} ${dayNumber(day)} de ${month(day)}`)
}

/** "14:00 a 15:00". */
export function timeRange(record: ClassRecord): string {
  return `${formatTime(record.startsAt)} a ${formatTime(classEndsAt(record))}`
}

export function classCount(count: number): string {
  return count === 1 ? "1 clase" : `${count} clases`
}

/** The id of a class's button on the agenda, where its card opens. */
export function classEventId(id: string): string {
  return `clase-${id}`
}
