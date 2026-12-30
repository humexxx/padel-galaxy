import * as React from "react"
import { collection, doc } from "firebase/firestore"
import { useBlocker } from "react-router"
import { toast } from "sonner"

import { addToCalendar } from "@/components/class/class-actions"
import {
  draftOf,
  draftProblems,
  hasChanged,
  newDraft,
  withPackage,
  withSelectedDates,
  withStudentCount,
  type ClassDraft,
  type DraftProblem,
} from "@/components/class/class-draft"
import { SessionDays } from "@/components/class/session-days"
import { ErrorIcon } from "@/components/icons"
import { PlayerCombobox } from "@/components/pozo/player-combobox"
import { Button } from "@/components/ui/button"
import { ChoiceButtons } from "@/components/ui/choice-buttons"
import { ResponsiveConfirm } from "@/components/ui/responsive-confirm"
import { ResponsiveDialog } from "@/components/ui/responsive-dialog"
import { Spinner } from "@/components/ui/spinner"
import { TextAreaField } from "@/components/ui/text-field"
import { useAuth } from "@/contexts/auth-context"
import { usePlayers } from "@/hooks/use-players"
import {
  MAX_STUDENTS,
  PACKAGE_OPTIONS,
  SESSIONS_BY_PACKAGE,
  createClassPackage,
  sessionLabel,
  sessionStartsFromDays,
  updateClass,
  type ClassRecord,
  type ClassStudent,
} from "@/lib/classes"
import { db } from "@/lib/firebase"
import { scrollBehavior } from "@/lib/motion"
import { createPlayer, findPlayerByName } from "@/lib/players"
import { settlesWithin } from "@/lib/settle"
import { ACTION_TOAST_MS } from "@/lib/toast"
import { cn } from "@/lib/utils"

const STUDENT_COUNTS = Array.from({ length: MAX_STUDENTS }, (_, i) => ({
  value: i + 1,
  label: String(i + 1),
}))

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Present = edit that single session. Absent = book a new package. */
  editing?: ClassRecord | null
  /** Every class there is. They tell who the regulars are, and which hours
   *  are taken. */
  classes: ClassRecord[]
  /** Called with the class that was changed, or the first of the new ones. */
  onSaved?: (saved: ClassRecord) => void
}

export function ClassForm({ open, onOpenChange, editing, classes, onSaved }: Props) {
  const { user } = useAuth()
  const { players: roster } = usePlayers()
  const isEdit = Boolean(editing)

  // A superadmin sees everybody's classes. Only their own keep them busy.
  const agenda = React.useMemo(
    () => classes.filter((c) => c.ownerId === (editing?.ownerId ?? user?.uid)),
    [classes, editing, user],
  )
  const regularIds = React.useMemo(
    () =>
      new Set(
        [...agenda]
          .sort((a, b) => b.startsAt - a.startsAt)
          .flatMap((c) => c.students.map((student) => student.id)),
      ),
    [agenda],
  )

  const [draft, setDraft] = React.useState<ClassDraft>(newDraft)
  const [initial, setInitial] = React.useState(draft)
  const [chosenTime, setChosenTime] = React.useState<string | null>(null)
  const [showProblems, setShowProblems] = React.useState(false)
  const [discarding, setDiscarding] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  // The phone's back gesture leaves the page, form and all.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      open &&
      !saving &&
      hasChanged(draft, initial) &&
      currentLocation.pathname !== nextLocation.pathname,
  )
  const studentsRef = React.useRef<HTMLDivElement>(null)
  const daysRef = React.useRef<HTMLElement>(null)

  // Reset to a clean slate (or to the edited class) every time the form is
  // opened, so a cancelled draft never leaks into the next booking.
  React.useEffect(() => {
    if (!open) return
    const fresh = editing ? draftOf(editing) : newDraft()
    setDraft(fresh)
    setInitial(fresh)
    setChosenTime(editing ? fresh.days[0].time : null)
    setShowProblems(false)
  }, [open, editing])

  const { students, packageType, days, notes } = draft
  // Editing touches one session; a new booking needs one day per session.
  const sessionCount = isEdit ? 1 : SESSIONS_BY_PACKAGE[packageType]
  const problems = draftProblems(draft, sessionCount)
  const problemAt = (field: DraftProblem["field"], index?: number) =>
    showProblems ? problems.find((p) => p.field === field && p.index === index) : undefined
  const pickedIds = React.useMemo(
    () => new Set(students.flatMap((s) => s.id ?? [])),
    [students],
  )

  function change(patch: Partial<ClassDraft>) {
    setDraft((curr) => ({ ...curr, ...patch }))
  }

  function handleSelectDates(dates: string[]) {
    const next = withSelectedDates(days, dates, sessionCount, chosenTime)
    if (next) {
      change({ days: next })
    } else {
      toast.info(`Ya marcaste los ${sessionCount} días. Desmarcá uno para cambiarlo.`, {
        id: "class-days-full",
      })
    }
  }

  function handleTimeChange(date: string, time: string, everyDay: boolean) {
    setChosenTime(time)
    change({ days: days.map((d) => (everyDay || d.date === date ? { ...d, time } : d)) })
  }

  function requestClose() {
    if (saving) return
    if (hasChanged(draft, initial)) setDiscarding(true)
    else onOpenChange(false)
  }

  function goToProblem({ field, index = 0 }: DraftProblem) {
    const place =
      field === "days" ? daysRef.current : (studentsRef.current?.children[index] as HTMLElement)
    place?.scrollIntoView({ block: field === "days" ? "start" : "center", behavior: scrollBehavior() })
    place
      ?.querySelector<HTMLElement>(field === "days" ? "td button[tabindex='0']" : "button")
      ?.focus({ preventScroll: true })
  }

  /** Turn each place into a real /players record, creating the ones typed
   *  fresh. Same resolution the pozo form does. Their writes are handed back
   *  unawaited: without a connection they don't end, and the class has to be
   *  queued behind them. */
  function resolveStudents(ownerId: string) {
    // Typed names reuse only your own players: a namesake in another
    // organizer's roster is someone else.
    const ownRoster = roster.filter((r) => r.ownerId === ownerId)
    const created: Promise<unknown>[] = []
    const resolved = students.map((student): ClassStudent => {
      const name = student.name.trim()
      if (student.id) return { id: student.id, name }
      const existing = findPlayerByName(ownRoster, name)
      if (existing) return { id: existing.id, name: existing.name }
      const id = doc(collection(db, "players")).id
      created.push(createPlayer({ id, ownerId, name }))
      return { id, name }
    })
    return { resolved, created }
  }

  async function saveEdit(record: ClassRecord, ownerId: string) {
    const [startsAt] = sessionStartsFromDays(days)
    const { resolved, created } = resolveStudents(ownerId)
    await Promise.all([
      updateClass(record.id, { startsAt, students: resolved, notes: notes.trim() || null }),
      ...created,
    ])
    const before = {
      startsAt: record.startsAt,
      students: record.students,
      notes: record.notes,
    }
    toast.success("Clase actualizada", {
      duration: ACTION_TOAST_MS,
      action: {
        label: "Deshacer",
        onClick: () => {
          updateClass(record.id, before).catch((err) => {
            console.error("Error undoing class edit:", err)
            toast.error("No se pudo guardar la clase")
          })
        },
      },
    })
    return { ...record, startsAt, students: resolved }
  }

  async function book(ownerId: string) {
    const { resolved, created } = resolveStudents(ownerId)
    const [records] = await Promise.all([
      createClassPackage({
        ownerId,
        students: resolved,
        packageType,
        startsAt: sessionStartsFromDays(days),
        notes,
      }),
      ...created,
    ])
    toast.success(sessionCount === 1 ? "Clase agendada" : `${sessionCount} clases agendadas`, {
      duration: ACTION_TOAST_MS,
      action: { label: "Agregar al calendario", onClick: () => addToCalendar(records) },
    })
    return records[0]
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    if (problems.length > 0) {
      setShowProblems(true)
      goToProblem(problems[0])
      return
    }
    if (!user) {
      toast.error("Tenés que iniciar sesión")
      return
    }
    const reportError = (err: unknown) => {
      console.error("Error saving class:", err)
      toast.error(editing ? "No se pudo guardar la clase" : "No se pudo agendar la clase")
    }
    setSaving(true)
    try {
      const work = editing ? saveEdit(editing, user.uid) : book(user.uid)
      if (!(await settlesWithin(work))) {
        onOpenChange(false)
        const waiting = toast.warning("La clase todavía no se guardó", {
          description: "Se guarda sola cuando vuelva la conexión. No cierres la app.",
          duration: 10_000,
        })
        work.catch(reportError).finally(() => toast.dismiss(waiting))
        return
      }
      const saved = await work
      onOpenChange(false)
      onSaved?.(saved)
    } catch (err) {
      reportError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !next && requestClose()}
      title={isEdit ? "Editar clase" : "Agendar clase"}
      description={
        editing && sessionLabel(editing)
          ? `${sessionLabel(editing)}. Las otras no cambian.`
          : undefined
      }
      tall
      fullScreen
      // The rows of a new package come and go, and a dialog sized to them
      // would move everything each time.
      className={cn("md:max-w-3xl", !isEdit && "sm:h-[min(88dvh,48rem,100dvh-var(--keyboard,0px)-2rem)]")}
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            className="hidden text-primary sm:inline-flex"
            onClick={requestClose}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button type="submit" form="class-form" disabled={saving}>
            {saving && <Spinner />}
            {saving
              ? "Guardando…"
              : isEdit
                ? "Guardar cambios"
                : sessionCount === 1
                  ? "Agendar clase"
                  : `Agendar ${sessionCount} clases`}
          </Button>
        </>
      }
    >
      <form
        id="class-form"
        noValidate
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 pb-2 md:grid-cols-2 md:grid-rows-[auto_1fr] md:items-start"
      >
        <div className="space-y-8">
          <Section title="Alumnos">
            <ChoiceButtons
              label="Cantidad de alumnos"
              value={students.length}
              options={STUDENT_COUNTS}
              onChange={(count) => change({ students: withStudentCount(students, count) })}
              disabled={saving}
            />
            <div ref={studentsRef} className="space-y-4 pt-2">
              {students.map((student, i) => (
                <div key={i} className="scroll-my-4">
                  <PlayerCombobox
                    ownerId={user?.uid}
                    value={student}
                    onChange={(next) =>
                      change({ students: students.map((s, j) => (j === i ? next : s)) })
                    }
                    players={roster}
                    recentIds={regularIds}
                    excludeIds={pickedIds}
                    label={students.length > 1 ? `Alumno ${i + 1}` : "Alumno de la clase"}
                    placeholder="Buscar o crear…"
                    error={problemAt("students", i)?.message}
                    disabled={saving}
                  />
                </div>
              ))}
            </div>
          </Section>

          {!isEdit && (
            <Section title="Paquete">
              <ChoiceButtons
                label="Paquete"
                value={packageType}
                options={PACKAGE_OPTIONS}
                onChange={(next) => setDraft((curr) => withPackage(curr, next))}
                disabled={saving}
              />
            </Section>
          )}
        </div>

        <Section
          ref={daysRef}
          className="md:col-start-2 md:row-span-2 md:row-start-1"
          title={sessionCount === 1 ? "Día y hora" : "Días y horas"}
          trailing={
            // In the heading's line, where coming and going moves nothing.
            problemAt("days") ? (
              <Problem problem={problemAt("days")} />
            ) : (
              sessionCount > 1 && (
                <span aria-live="polite" className="tabular-nums">
                  {days.length} de {sessionCount}
                </span>
              )
            )
          }
        >
          <SessionDays
            days={days}
            sessionCount={sessionCount}
            editing={editing}
            agenda={agenda}
            onSelect={handleSelectDates}
            onTimeChange={handleTimeChange}
            onRemove={
              isEdit
                ? undefined
                : (date) => change({ days: days.filter((d) => d.date !== date) })
            }
            suggestEveryDay={chosenTime === null}
            disabled={saving}
          />
        </Section>

        <TextAreaField
          label="Notas (opcional)"
          example="Trabajar volea y bandeja"
          value={notes}
          onChange={(e) => change({ notes: e.target.value })}
          disabled={saving}
          className="pt-1.5"
        />
      </form>

      <ResponsiveConfirm
        open={discarding || blocker.state === "blocked"}
        onOpenChange={(next) => {
          setDiscarding(next)
          if (!next) blocker.reset?.()
        }}
        title={isEdit ? "¿Descartar los cambios?" : "¿Descartar la clase?"}
        cancelLabel="Seguir editando"
        actions={[
          {
            label: "Descartar",
            destructive: true,
            onSelect: () => {
              setDiscarding(false)
              if (blocker.state === "blocked") blocker.proceed()
              else onOpenChange(false)
            },
          },
        ]}
      />
    </ResponsiveDialog>
  )
}

function Section({
  ref,
  title,
  trailing,
  className,
  children,
}: {
  ref?: React.Ref<HTMLElement>
  title: string
  trailing?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const id = React.useId()
  return (
    <section ref={ref} aria-labelledby={id} className={cn("space-y-2", className)}>
      <div className="flex min-h-6 items-center justify-between px-4 text-sm text-muted-foreground">
        <h3 id={id} className="text-base leading-6 font-medium text-foreground">
          {title}
        </h3>
        {trailing}
      </div>
      {children}
    </section>
  )
}

function Problem({ problem }: { problem?: DraftProblem }) {
  if (!problem) return null
  return (
    <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
      <ErrorIcon className="size-4 shrink-0" />
      {problem.message}
    </p>
  )
}
