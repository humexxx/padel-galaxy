import * as React from "react"
import { Popover } from "@base-ui/react/popover"

import {
  classEventId,
  dayTitle,
  timeRange,
  type ClassState,
} from "@/components/class/agenda-days"
import { EditButton, MoreMenu, NextStep, StateBadge } from "@/components/class/class-detail-parts"
import { StudentNames } from "@/components/class/student-names"
import {
  CalendarAddOnIcon,
  CloseIcon,
  LocationOnIcon,
  NotesIcon,
  Package2Icon,
} from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Monogram } from "@/components/ui/monogram"
import { useMediaQuery } from "@/hooks/use-media-query"
import { dayKey, type ClassRecord, type ClassStatus } from "@/lib/classes"

type Props = {
  open: boolean
  record: ClassRecord
  state: ClassState
  packageTitle: string
  packageDays: string | null
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onSetStatus: (status: ClassStatus) => void
  /** Missing when nothing of it can go to a calendar. */
  onExport?: () => void
  children?: React.ReactNode
}

const eventOf = (id: string) => document.getElementById(classEventId(id))

/** The class on the agenda, and where it last was once it's gone from there:
 *  one that ends while its card is open moves to the other list. */
function anchorAt(id: string) {
  let rect: DOMRect | null = null
  return {
    get contextElement() {
      return eventOf(id) ?? undefined
    },
    getBoundingClientRect() {
      rect = eventOf(id)?.getBoundingClientRect() ?? rect ?? new DOMRect()
      return rect
    },
  }
}

/** A class as a card next to its event, like Calendar's on the web. The
 *  agenda stays in view, and in use, behind it. */
export function ClassPopover({
  open,
  record,
  state,
  packageTitle,
  packageDays,
  onClose,
  onEdit,
  onDelete,
  onSetStatus,
  onExport,
  children,
}: Props) {
  const popupRef = React.useRef<HTMLDivElement>(null)
  const roomBeside = useMediaQuery("(min-width: 48rem)")
  const anchor = React.useMemo(() => anchorAt(record.id), [record.id])

  // The card goes with its class: once that one has scrolled out of sight,
  // nothing would say what it is about.
  const close = React.useEffectEvent(onClose)
  React.useEffect(() => {
    const event = open && eventOf(record.id)
    if (!event) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => !e.isIntersecting && e.target.isConnected)) close()
    })
    observer.observe(event)
    return () => observer.disconnect()
  }, [open, record.id])

  function finalFocus() {
    const focused = document.activeElement
    const elsewhere =
      focused && focused !== document.body && !popupRef.current?.contains(focused)
    return elsewhere ? false : eventOf(record.id)
  }

  return (
    <Popover.Root
      open={open}
      modal="trap-focus"
      onOpenChange={(next, { reason, event }) => {
        if (next) return
        // Pressing a class, this one or another, has its own answer.
        const pressed = event.target instanceof Element ? event.target : null
        if (reason === "outside-press" && pressed?.closest(`[id^="${classEventId("")}"]`)) return
        onClose()
      }}
    >
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          side={roomBeside ? "left" : "bottom"}
          align="start"
          sideOffset={8}
          collisionPadding={16}
          collisionAvoidance={{ side: "shift", align: "shift", fallbackAxisSide: "none" }}
          className="isolate z-50"
        >
          <Popover.Popup
            ref={popupRef}
            data-slot="popover-content"
            initialFocus={popupRef}
            finalFocus={finalFocus}
            className="flex max-h-[calc(100dvh-var(--keyboard,0px)-2rem)] w-md max-w-[calc(100vw-2rem)] origin-(--transform-origin) flex-col rounded-[28px] bg-background text-foreground shadow-elevation-3 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none"
          >
            <div className="flex shrink-0 justify-end px-3 pt-3">
              <EditButton onClick={onEdit} />
              {onExport && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="pointer-coarse:size-12"
                  aria-label="Agregar al calendario"
                  onClick={onExport}
                >
                  <CalendarAddOnIcon />
                </Button>
              )}
              <MoreMenu state={state} withCancel onSetStatus={onSetStatus} onDelete={onDelete} />
              <Popover.Close
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="pointer-coarse:size-12"
                    aria-label="Cerrar"
                  />
                }
              >
                <CloseIcon />
              </Popover.Close>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pt-1 pb-6">
              <Popover.Title className="text-[1.375rem] leading-7 font-normal wrap-anywhere">
                <StudentNames students={record.students} />
              </Popover.Title>
              <Popover.Description
                render={<div />}
                className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums"
              >
                {dayTitle(dayKey(record.startsAt))} · {timeRange(record)}
                <StateBadge state={state} />
              </Popover.Description>
              <div className="mt-4 text-sm">
                {record.students.length > 1 && (
                  <ul aria-label="Alumnos">
                    {record.students.map((student) => (
                      <li key={student.id} className="flex min-h-10 items-center gap-4">
                        <Monogram name={student.name} className="size-8 text-sm" />
                        <span className="min-w-0 wrap-anywhere">{student.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Fact icon={<Package2Icon />}>
                  {packageTitle}
                  {packageDays && (
                    <span className="block text-muted-foreground">{packageDays}</span>
                  )}
                </Fact>
                {record.location && <Fact icon={<LocationOnIcon />}>{record.location}</Fact>}
                {record.notes && (
                  <Fact icon={<NotesIcon />}>
                    <span className="whitespace-pre-line">{record.notes}</span>
                  </Fact>
                )}
              </div>
            </div>
            {state !== "upcoming" && (
              <div className="flex shrink-0 justify-end px-6 pb-6">
                <NextStep state={state} onSetStatus={onSetStatus} />
              </div>
            )}
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Fact({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-10 gap-4 py-2 leading-5">
      <span className="flex h-6 w-8 shrink-0 items-center justify-center text-muted-foreground">
        {icon}
      </span>
      <p className="min-w-0 self-center wrap-anywhere">{children}</p>
    </div>
  )
}
