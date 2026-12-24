import * as React from "react"

import { classState, dayTitle, packageOf, timeRange } from "@/components/class/agenda-days"
import { addToCalendar, changeStatus, exportOptions } from "@/components/class/class-actions"
import { EditButton, MoreMenu, NextStep, StateBadge } from "@/components/class/class-detail-parts"
import { ClassPopover } from "@/components/class/class-popover"
import {
  BlockIcon,
  CalendarAddOnIcon,
  LocationOnIcon,
  NotesIcon,
  Package2Icon,
} from "@/components/icons"
import { List, ListRow } from "@/components/ui/list"
import { Monogram } from "@/components/ui/monogram"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { useIsMobile } from "@/hooks/use-media-query"
import {
  dayKey,
  formatDayHeading,
  packageLabel,
  sessionLabel,
  type ClassRecord,
  type ClassStatus,
} from "@/lib/classes"

type Props = {
  /** The class to show. Null closes it. */
  record: ClassRecord | null
  /** The whole agenda, where the rest of its package is. */
  classes: ClassRecord[]
  now: number
  onClose: () => void
  onEdit: (record: ClassRecord) => void
  onDelete: (record: ClassRecord) => void
}

/** Everything about one class, and everything that can be done with it: a
 *  sheet on phones, a card next to the class from `sm` up. */
export function ClassDetail({ record, classes, now, onClose, onEdit, onDelete }: Props) {
  const isMobile = useIsMobile()
  const [exporting, setExporting] = React.useState(false)
  // Keep it on screen while it closes.
  const [shown, setShown] = React.useState(record)
  if (record && record !== shown) setShown(record)
  if (!shown) return null

  const state = classState(shown, now)
  const packageClasses = packageOf(shown, classes)
  const others = packageClasses
    .filter((c) => c.id !== shown.id)
    .sort((a, b) => a.startsAt - b.startsAt)
    .map((c) => formatDayHeading(c.startsAt, now).replace(",", "").toLocaleLowerCase("es"))
  const packageTitle = sessionLabel(shown) ?? packageLabel(shown.packageType)
  const packageDays = others.length > 0 ? `Las otras: ${others.join(", ")}` : null
  const exports = exportOptions(shown, packageClasses)

  function setStatus(status: ClassStatus) {
    onClose()
    void changeStatus(shown!, status)
  }

  function exportClasses(records: ClassRecord[]) {
    setExporting(false)
    addToCalendar(records)
  }

  function startExport() {
    if (exports.length === 1 && state !== "cancelled") exportClasses(exports[0].records)
    else setExporting(true)
  }

  const question = (
    <ResponsiveConfirm
      open={exporting}
      onOpenChange={setExporting}
      title="¿Qué agregás al calendario?"
      actions={exports.map(({ label, records }) => ({
        label,
        onSelect: () => exportClasses(records),
      }))}
    />
  )

  if (!isMobile) {
    return (
      <ClassPopover
        // Another class is another card, that opens in its own place.
        key={shown.id}
        open={record !== null}
        record={shown}
        state={state}
        packageTitle={packageTitle}
        packageDays={packageDays}
        onClose={onClose}
        onEdit={() => onEdit(shown)}
        onDelete={() => onDelete(shown)}
        onSetStatus={setStatus}
        onExport={exports.length > 0 ? startExport : undefined}
      >
        {question}
      </ClassPopover>
    )
  }

  return (
    <ResponsiveDialog
      open={record !== null}
      onOpenChange={(open) => !open && onClose()}
      title={dayTitle(dayKey(shown.startsAt))}
      description={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base text-foreground tabular-nums">
          {timeRange(shown)}
          <StateBadge state={state} />
        </span>
      }
      headerActions={
        <>
          <EditButton onClick={() => onEdit(shown)} />
          <MoreMenu state={state} onSetStatus={setStatus} onDelete={() => onDelete(shown)} />
        </>
      }
      footer={state !== "upcoming" && <NextStep state={state} onSetStatus={setStatus} />}
    >
      <div className="space-y-4">
        <List aria-label="Alumnos">
          {shown.students.map((student) => (
            <ListRow
              key={student.id}
              leading={<Monogram name={student.name} />}
              title={student.name}
            />
          ))}
        </List>
        <List>
          <ListRow leading={<Package2Icon />} title={packageTitle} supporting={packageDays} />
          {shown.location && <ListRow leading={<LocationOnIcon />} title={shown.location} />}
          {shown.notes && (
            <ListRow
              leading={<NotesIcon />}
              title={<span className="whitespace-pre-line">{shown.notes}</span>}
            />
          )}
        </List>
        {(exports.length > 0 || state !== "cancelled") && (
          <List>
            {exports.length > 0 && (
              <ListRow
                leading={<CalendarAddOnIcon />}
                title="Agregar al calendario"
                onClick={startExport}
              />
            )}
            {state !== "cancelled" && (
              <ListRow
                leading={<BlockIcon />}
                title="Cancelar clase"
                onClick={() => setStatus("cancelled")}
              />
            )}
          </List>
        )}
      </div>
      {question}
    </ResponsiveDialog>
  )
}
