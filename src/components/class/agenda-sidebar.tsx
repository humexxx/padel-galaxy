import { MonthCalendar } from "@/components/class/month-calendar"
import { GroupsIcon } from "@/components/icons"
import { Monogram } from "@/components/ui/monogram"
import type { StudentSummary } from "@/lib/classes"
import { cn } from "@/lib/utils"

type Props = React.ComponentProps<typeof MonthCalendar> & {
  students: StudentSummary[]
  studentId: string | null
  onSelectStudent: (id: string | null) => void
}

/** Beside the agenda where there is room: when, and who. */
export function AgendaSidebar({ students, studentId, onSelectStudent, ...calendar }: Props) {
  return (
    <>
      <MonthCalendar {...calendar} />
      {students.length > 1 && (
        <section aria-labelledby="agenda-students" className="mt-4 space-y-1">
          <h2
            id="agenda-students"
            className="flex h-10 items-center px-3 text-sm font-medium text-muted-foreground"
          >
            Alumnos
          </h2>
          <ul>
            <StudentRow
              leading={<GroupsIcon className="size-6" />}
              name="Todos"
              selected={studentId === null}
              onClick={() => onSelectStudent(null)}
            />
            {students.map((student) => (
              <StudentRow
                key={student.id}
                leading={<Monogram name={student.name} className="size-6 text-xs" />}
                name={student.name}
                count={student.count}
                selected={studentId === student.id}
                onClick={() => onSelectStudent(studentId === student.id ? null : student.id)}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function StudentRow({
  leading,
  name,
  count,
  selected,
  onClick,
}: {
  leading: React.ReactNode
  name: string
  count?: number
  selected: boolean
  onClick: () => void
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        className={cn(
          "flex h-10 w-full items-center gap-3 rounded-full px-3 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:h-12",
          selected
            ? "bg-secondary font-medium text-secondary-foreground"
            : "hover:bg-foreground/8 active:bg-foreground/12",
        )}
      >
        {leading}
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {count !== undefined && (
          <span className="shrink-0 pr-1 text-xs tabular-nums">
            {count}
            <span className="sr-only"> clases</span>
          </span>
        )}
      </button>
    </li>
  )
}
