import * as React from "react"

import { studentsLabel, type ClassStudent } from "@/lib/classes"

/** The same as `studentsLabel`, with each name in one piece: the lines break
 *  between them. */
export function StudentNames({
  students,
  className,
}: {
  students: ClassStudent[]
  /** For each name. */
  className?: string
}) {
  const names = students.filter((student) => student.name.trim())
  if (names.length === 0) return <span className={className}>{studentsLabel(names)}</span>
  return names.map(({ id, name }, i) => (
    <React.Fragment key={id}>
      {i > 0 && " "}
      <span className="inline-block max-w-full">
        <span className={className}>{name.trim()}</span>
        {i < names.length - 2 && ","}
      </span>
      {i === names.length - 2 && " y"}
    </React.Fragment>
  ))
}
