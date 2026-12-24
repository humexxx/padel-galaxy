import type { PlayerSelection } from "@/components/pozo/player-combobox"
import {
  DEFAULT_DURATION_MIN,
  SESSIONS_BY_PACKAGE,
  classEndsAt,
  dateInputValue,
  defaultClassStart,
  mergeSessionDays,
  sessionStartsFromDays,
  timeInputValue,
  type ClassPackageType,
  type ClassRecord,
  type SessionDay,
} from "@/lib/classes"
import { normalizeName } from "@/lib/players"

/** A class as it is being filled in. */
export type ClassDraft = {
  students: PlayerSelection[]
  packageType: ClassPackageType
  days: SessionDay[]
  notes: string
}

const NOBODY: PlayerSelection = { id: null, name: "" }

export function newDraft(): ClassDraft {
  return { students: [NOBODY], packageType: "individual", days: [], notes: "" }
}

export function draftOf(record: ClassRecord): ClassDraft {
  return {
    students: record.students.map(({ id, name }) => ({ id, name })),
    packageType: record.packageType,
    days: [{ date: dateInputValue(record.startsAt), time: timeInputValue(record.startsAt) }],
    notes: record.notes ?? "",
  }
}

/** Whether the draft says anything that isn't in the other one. The number of
 *  students and the package are a tap away: they aren't worth a question. */
export function hasChanged(draft: ClassDraft, from: ClassDraft): boolean {
  const said = ({ students, days, notes }: ClassDraft) =>
    JSON.stringify([students.filter((s) => s.name.trim()), days, notes.trim()])
  return said(draft) !== said(from)
}

/** Fewer places drop the last students, more leave the chosen ones alone. */
export function withStudentCount(students: PlayerSelection[], count: number): PlayerSelection[] {
  return Array.from({ length: count }, (_, i) => students[i] ?? NOBODY)
}

/** A smaller package keeps the earliest days already marked. */
export function withPackage(draft: ClassDraft, packageType: ClassPackageType): ClassDraft {
  return {
    ...draft,
    packageType,
    days: draft.days.slice(0, SESSIONS_BY_PACKAGE[packageType]),
  }
}

/** The next full hour, or 9 in the morning when it is too late for that. */
function suggestedTime(): string {
  return timeInputValue(defaultClassStart())
}

/**
 * The days after a tap on the calendar, which hands over the whole new
 * selection. Null when the package is already full: the tap is refused, and
 * the caller says why. A class on its own isn't "full", it just moves.
 * `lastTime` is for when no marked day is left to take the time from.
 */
export function withSelectedDates(
  days: SessionDay[],
  selected: string[],
  sessionCount: number,
  lastTime: string | null = null,
): SessionDay[] | null {
  const time = lastTime ?? suggestedTime()
  if (selected.length <= sessionCount) return mergeSessionDays(days, selected, time)
  if (sessionCount > 1) return null
  const added = selected.find((date) => days.every((d) => d.date !== date))
  return added ? [{ date: added, time: days[0]?.time ?? time }] : days
}

/** The class that is already on at that time. Worth saying, not worth
 *  forbidding: two courts, a guest coach, a class about to be moved. */
export function clashingClass(
  day: SessionDay,
  agenda: ClassRecord[],
  editing?: ClassRecord | null,
): ClassRecord | undefined {
  const [startsAt] = sessionStartsFromDays([day])
  const endsAt = startsAt + (editing?.durationMin ?? DEFAULT_DURATION_MIN) * 60_000
  return agenda.find(
    (c) =>
      c.id !== editing?.id &&
      c.status !== "cancelled" &&
      c.startsAt < endsAt &&
      classEndsAt(c) > startsAt,
  )
}

export type DraftProblem = {
  field: "students" | "days"
  /** Which student, by position. */
  index?: number
  message: string
}

/** What is left to do before the class can be saved, in the form's order. */
export function draftProblems(
  { students, days }: Pick<ClassDraft, "students" | "days">,
  sessionCount: number,
): DraftProblem[] {
  const problems: DraftProblem[] = []
  const seen = new Set<string>()
  students.forEach((student, index) => {
    const name = normalizeName(student.name)
    if (!name) {
      problems.push({ field: "students", index, message: "Elegí un alumno" })
    } else if (seen.has(name)) {
      problems.push({
        field: "students",
        index,
        message: `${student.name.trim()} ya está en la clase`,
      })
    }
    seen.add(name)
  })
  const missing = sessionCount - days.length
  if (missing > 0) problems.push({ field: "days", message: missingDays(missing, sessionCount) })
  return problems
}

function missingDays(missing: number, sessionCount: number): string {
  if (sessionCount === 1) return "Marcá el día"
  if (missing === sessionCount) return `Marcá ${sessionCount} días`
  return missing === 1 ? "Falta marcar 1 día" : `Falta marcar ${missing} días`
}
