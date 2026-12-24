import * as React from "react"
import { createPortal } from "react-dom"

import { classCount } from "@/components/class/agenda-days"
import { CheckIcon } from "@/components/icons"
import { List, ListRow, ListSection } from "@/components/ui/list"
import { Monogram } from "@/components/ui/monogram"
import type { StudentSummary } from "@/lib/classes"

type Props = {
  ref: React.RefObject<HTMLDivElement | null>
  students: StudentSummary[]
  studentId: string | null
  onSelect: (id: string | null) => void
  onClose: () => void
}

/**
 * What the search offers before anything is typed: the students, to see the
 * classes of one. It lies over the content instead of taking its place, so
 * the agenda is where it was for whoever changes their mind.
 */
export function StudentPicker({ ref, students, studentId, onSelect, onClose }: Props) {
  const markerRef = React.useRef<HTMLSpanElement>(null)
  const [frame, setFrame] = React.useState<HTMLElement | null>(null)
  React.useLayoutEffect(() => {
    setFrame(markerRef.current?.closest("main")?.parentElement ?? document.body)
  }, [])

  // The create button lies under the list, and Tab would stop at it first.
  // It isn't taken away: the page would lose the room it leaves for it, and
  // with it its place.
  React.useLayoutEffect(() => {
    const covered = frame?.querySelector("[data-slot=fab]")
    covered?.toggleAttribute("inert", true)
    return () => void covered?.toggleAttribute("inert", false)
  }, [frame])

  return (
    <>
      <span ref={markerRef} hidden />
      {frame &&
        createPortal(
          <div
            ref={ref}
            // The field keeps the focus while a row is pressed. Without it
            // the list would be gone before the tap is over.
            onMouseDown={(e) => {
              if ((e.target as Element).closest("button")) e.preventDefault()
            }}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
            className="absolute inset-0 z-30 overflow-y-auto overscroll-contain bg-background px-4 pt-3 pb-6 sm:px-6"
          >
            <ListSection title="Alumnos" className="mx-auto max-w-5xl">
              <List>
                {students.map(({ id, name, count }) => {
                  const selected = id === studentId
                  return (
                    <ListRow
                      key={id}
                      leading={<Monogram name={name} />}
                      title={name}
                      trailing={
                        <>
                          {classCount(count)}
                          {selected && <CheckIcon />}
                        </>
                      }
                      aria-label={`${name}, ${classCount(count)}${selected ? ", elegido" : ""}`}
                      selected={selected}
                      onClick={() => {
                        onSelect(selected ? null : id)
                        onClose()
                      }}
                    />
                  )
                })}
              </List>
            </ListSection>
          </div>,
          frame,
        )}
    </>
  )
}
