import {
  classEventId,
  classState,
  timeRange,
  type ClassState,
} from "@/components/class/agenda-days"
import { StudentNames } from "@/components/class/student-names"
import { CheckCircleIcon, NotesIcon } from "@/components/icons"
import {
  classEndsAt,
  formatTime,
  sessionLabel,
  studentsLabel,
  type ClassRecord,
} from "@/lib/classes"
import { cn } from "@/lib/utils"

type Props = {
  record: ClassRecord
  now: number
  onOpen: (record: ClassRecord) => void
  onToggleDone: (record: ClassRecord) => void
}

const SURFACE: Record<ClassState, string> = {
  live: "bg-primary text-primary-foreground",
  upcoming: "bg-secondary text-secondary-foreground",
  unmarked: "bg-card text-card-foreground",
  done: "bg-card text-card-foreground",
  cancelled: "bg-muted text-muted-foreground",
}

// The ring takes the text's colour: the usual one is the background of the
// class that is on.
const TARGET =
  "rounded-[inherit] transition-colors outline-none hover:bg-current/8 focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset active:bg-current/12"

/**
 * A class on the agenda. Tapping it opens it; once it has started, the
 * circle at its end marks it as taught, as in a list of tasks.
 */
export function ClassEvent({ record, now, onOpen, onToggleDone }: Props) {
  const state = classState(record, now)
  const facts = [
    state === "live" && `En curso hasta las ${formatTime(classEndsAt(record))}`,
    state === "cancelled" && "Cancelada",
    state !== "live" && timeRange(record),
    sessionLabel(record),
  ].filter((fact) => typeof fact === "string")

  return (
    <li className={cn("flex rounded-2xl", SURFACE[state])}>
      <button
        type="button"
        id={classEventId(record.id)}
        aria-haspopup="dialog"
        onClick={() => onOpen(record)}
        className={cn("flex min-h-18 min-w-0 flex-1 flex-col justify-center px-4 py-3 text-left", TARGET)}
      >
        <span className="block text-base leading-6">
          <StudentNames
            students={record.students}
            className={state === "cancelled" ? "line-through" : "font-medium"}
          />{" "}
        </span>
        {/* Each fact brings its own dot, and the one that starts a line is
            pulled out of sight. */}
        <span className="block w-full overflow-hidden text-sm leading-5 tabular-nums">
          <span className="-ml-3 flex flex-wrap">
            {facts.map((fact) => (
              <span
                key={fact}
                className="relative pl-3 whitespace-nowrap before:absolute before:left-1 before:content-['·']"
              >
                {fact}
              </span>
            ))}
          </span>
        </span>
        {record.notes && (
          <span className="flex items-center gap-2 text-sm leading-5">
            <NotesIcon className="size-4 shrink-0" />
            <span className="truncate">{record.notes}</span>
          </span>
        )}
      </button>
      {(state === "live" || state === "unmarked" || state === "done") && (
        <button
          type="button"
          role="checkbox"
          aria-checked={state === "done"}
          aria-label={`Dada, clase de ${studentsLabel(record.students)}`}
          onClick={() => onToggleDone(record)}
          className={cn("flex w-14 shrink-0 items-center justify-center", TARGET)}
        >
          {state === "done" ? (
            <CheckCircleIcon filled className="text-success" />
          ) : (
            <span className="size-5 rounded-full border-2 border-current" />
          )}
        </button>
      )}
    </li>
  )
}
