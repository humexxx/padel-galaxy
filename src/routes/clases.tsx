import * as React from "react"
import { useSearchParams } from "react-router"

import { Agenda, AgendaSkeleton } from "@/components/class/agenda"
import { AgendaBar } from "@/components/class/agenda-bar"
import {
  agendaWeeks,
  classCount,
  dayMarks,
  monthSteps,
  monthTitle,
  type AgendaTab,
} from "@/components/class/agenda-days"
import { AgendaSidebar } from "@/components/class/agenda-sidebar"
import { addToCalendar, changeStatus } from "@/components/class/class-actions"
import { ClassDetail } from "@/components/class/class-detail"
import { ClassForm } from "@/components/class/class-form"
import { DateStrip } from "@/components/class/date-strip"
import { DeleteClassDialog } from "@/components/class/delete-class-dialog"
import { ExportButton } from "@/components/class/export-button"
import { NoClasses } from "@/components/class/no-classes"
import { PinnedRow } from "@/components/class/pinned-row"
import { StudentPicker } from "@/components/class/student-picker"
import { useAgendaScroll } from "@/components/class/use-agenda-scroll"
import { useFollowedMonth } from "@/components/class/use-followed-month"
import { usePaneHeight } from "@/components/class/use-pane-height"
import { useSearchFocus } from "@/components/class/use-search-focus"
import { AddIcon, ErrorIcon } from "@/components/icons"
import { PageContainer } from "@/components/page-container"
import { Fab } from "@/components/shell/fab"
import { PageHeader } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { InputChip } from "@/components/ui/chip"
import { EmptyState } from "@/components/ui/empty-state"
import { Monogram } from "@/components/ui/monogram"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabSwipe } from "@/components/ui/use-tab-swipe"
import { useClasses } from "@/hooks/use-classes"
import { useMediaQuery } from "@/hooks/use-media-query"
import { useNow } from "@/hooks/use-now"
import {
  dateFromInputValue,
  dayKey,
  groupByDay,
  isAhead,
  isUpcoming,
  splitClasses,
  studentIndex,
  type ClassDayGroup,
  type ClassRecord,
} from "@/lib/classes"
import { normalizeName } from "@/lib/players"

const TABS = ["proximas", "pasadas"] as const

export function ClasesPage() {
  const { classes, hydrated, unavailable } = useClasses()
  // A minute is fine: the only thing the clock decides here is when a class
  // starts and when it slides from "Próximas" to "Pasadas".
  const now = useNow(60_000)
  const today = dayKey(now)
  const hasPanes = useMediaQuery("(min-width: 48rem) and (min-height: 36rem)")
  const isWide = useMediaQuery("(min-width: 64rem) and (min-height: 36rem)")

  const [tab, setTab] = React.useState<AgendaTab>("proximas")
  const [search, setSearch] = React.useState("")
  const [studentId, setStudentId] = React.useState<string | null>(null)
  const [openId, setOpenId] = React.useState<string | null>(null)
  // Closing keeps `editing`: the form says which of the two it is until it
  // is off the screen.
  const [form, setForm] = React.useState<{ open: boolean; editing: ClassRecord | null }>({
    open: false,
    editing: null,
  })
  const [deleting, setDeleting] = React.useState<ClassRecord | null>(null)

  const [params, setParams] = useSearchParams()
  const wantsNew = params.has("nueva")
  React.useEffect(() => {
    if (!wantsNew) return
    setForm({ open: true, editing: null })
    setParams(
      (curr) => {
        curr.delete("nueva")
        return curr
      },
      { replace: true },
    )
  }, [wantsNew, setParams])

  // Who's on the agenda. Built from every class, so a regular stays
  // filterable from "Pasadas" once their last session has passed.
  const students = React.useMemo(() => studentIndex(classes), [classes])
  const weeks = React.useMemo(() => agendaWeeks(classes, today), [classes, today])

  const query = normalizeName(search)
  const filtering = Boolean(query || studentId)
  const isListed = React.useCallback(
    ({ students }: ClassRecord) =>
      (!studentId || students.some((s) => s.id === studentId)) &&
      (!query || students.some((s) => normalizeName(s.name).includes(query))),
    [studentId, query],
  )
  const { ahead, past } = React.useMemo(
    () => splitClasses(classes.filter(isListed), now),
    [classes, isListed, now],
  )
  // The cancelled ones are on their day, but nobody has to turn up.
  const upcoming = React.useMemo(() => ahead.filter((c) => isUpcoming(c, now)), [ahead, now])

  const lists = React.useMemo<Record<AgendaTab, ClassDayGroup[]>>(() => {
    const proximas = groupByDay(ahead)
    // Today is on the agenda even when it's free. It is the first thing a
    // coach comes to check.
    if (!filtering && proximas.length > 0 && proximas[0].key > today) {
      proximas.unshift({ key: today, ts: now, classes: [] })
    }
    return { proximas, pasadas: groupByDay(past) }
  }, [ahead, past, filtering, today, now])

  const groups = lists[tab]
  const other: AgendaTab = tab === "proximas" ? "pasadas" : "proximas"
  const marks = React.useMemo(() => dayMarks(groups, lists[other]), [groups, lists, other])
  const days = React.useMemo(() => groups.map((g) => g.key), [groups])
  const { listRef, day, goTo } = useAgendaScroll(days, [tab, query, studentId].join("|"))
  const reading = day ?? today
  const [month, setMonth] = useFollowedMonth(reading)

  const goToDay = React.useCallback(
    (key: string, focus?: boolean) => {
      const listWith = (day: string) =>
        [tab, other].find((name) => lists[name].some((g) => g.key === day))
      // Nothing left today: what comes next is as close as it gets.
      const target = key === today && !listWith(key) ? lists.proximas[0]?.key : key
      // The days run on from one list to the other.
      const list = target && listWith(target)
      if (!list) return
      setTab(list)
      goTo(target, focus)
    },
    [lists, tab, other, today, goTo],
  )

  // On wider screens the class stays in reach of the pointer while its card
  // is open, and pressing it again puts the card away.
  const openDetail = React.useCallback(
    ({ id }: ClassRecord) => setOpenId((curr) => (curr === id ? null : id)),
    [],
  )
  const toggleDone = React.useCallback(
    (record: ClassRecord) =>
      void changeStatus(record, record.status === "done" ? "scheduled" : "done"),
    [],
  )

  const opened = classes.find((c) => c.id === openId) ?? null
  const loading = !hydrated && classes.length === 0
  const nothingYet = hydrated && classes.length === 0
  const counts: Record<AgendaTab, number> = { proximas: upcoming.length, pasadas: past.length }

  const pickerRef = React.useRef<HTMLDivElement>(null)
  const searching = useSearchFocus(pickerRef)
  const picking = searching && !search && !hasPanes && students.length > 1
  const student = studentId && students.find((s) => s.id === studentId)
  const swipe = useTabSwipe({ value: tab, values: TABS, onChange: setTab })

  function openForm(editing: ClassRecord | null) {
    setOpenId(null)
    setForm({ open: true, editing })
  }

  function clearFilters() {
    setSearch("")
    setStudentId(null)
  }

  /** Leaves what was just saved in view, wherever that is. */
  function showSaved(record: ClassRecord) {
    if (!isListed(record)) clearFilters()
    setTab(isAhead(record, Date.now()) ? "proximas" : "pasadas")
    const moved = !form.editing || dayKey(form.editing.startsAt) !== dayKey(record.startsAt)
    if (moved) goTo(dayKey(record.startsAt))
  }

  function goToToday() {
    setMonth(dateFromInputValue(today))
    goToDay(today)
  }

  const canExport = loading || classes.length > 0
  const exportProps = {
    count: upcoming.length,
    disabled: loading,
    onClick: () => addToCalendar(upcoming),
  }
  const header = (
    <PageHeader
      title="Clases"
      titleHidden={isWide && !nothingYet}
      search={{ value: search, onChange: setSearch, placeholder: "Buscar por alumno" }}
      actions={canExport && !isWide && <ExportButton {...exportProps} />}
    />
  )

  const noClasses = (
    <NoClasses
      tab={nothingYet ? "proximas" : tab}
      filtering={filtering && !nothingYet}
      elsewhere={counts[other]}
      onClear={clearFilters}
      onCreate={() => openForm(null)}
    />
  )

  const tabs = (
    <TabsList>
      <TabsTrigger value="proximas">
        Próximas
        <span className="sr-only">, {classCount(counts.proximas)}</span>
      </TabsTrigger>
      <TabsTrigger value="pasadas">
        Pasadas
        <span className="sr-only">, {classCount(counts.pasadas)}</span>
      </TabsTrigger>
    </TabsList>
  )

  // The strip and the bar say which month is being read.
  const monthAbove = !hasPanes || isWide
  const list = loading ? (
    <AgendaSkeleton monthAbove={monthAbove} />
  ) : groups.length > 0 ? (
    <Agenda
      groups={groups}
      today={today}
      now={now}
      emptyDay={
        past.some((c) => dayKey(c.startsAt) === today)
          ? "No te quedan clases hoy"
          : "Hoy no tenés clases"
      }
      monthAbove={monthAbove}
      onOpen={openDetail}
      onToggleDone={toggleDone}
    />
  ) : (
    noClasses
  )

  const position = { today, current: day, marks, onSelect: goToDay }

  return (
    <PageContainer className="space-y-0">
      {header}
      <p role="status" className="sr-only">
        {filtering && `${classCount(counts.proximas)} por venir, ${counts.pasadas} pasadas`}
      </p>
      {nothingYet && unavailable ? (
        <div role="status">
          <EmptyState
            icon={ErrorIcon}
            title="No pudimos cargar tus clases"
            action={
              <Button className="hidden sm:inline-flex" onClick={() => openForm(null)}>
                <AddIcon />
                Agendar clase
              </Button>
            }
          >
            Revisá la conexión y volvé a intentar.
          </EmptyState>
        </div>
      ) : nothingYet ? (
        noClasses
      ) : hasPanes ? (
        <Panes
          tab={tab}
          onTabChange={setTab}
          bar={
            isWide && (
              <AgendaBar
                month={monthTitle(reading, today)}
                {...monthSteps(reading, groups, lists[other])}
                onSelect={goToDay}
                onToday={goToToday}
              >
                <ExportButton {...exportProps} iconOnly />
              </AgendaBar>
            )
          }
          tabs={tabs}
          sidebar={
            <AgendaSidebar
              {...position}
              month={month}
              onMonthChange={setMonth}
              onToday={isWide ? undefined : goToToday}
              from={weeks[0][0]}
              to={weeks[weeks.length - 1][6]}
              students={students}
              studentId={studentId}
              onSelectStudent={setStudentId}
            />
          }
        >
          <div ref={listRef} className="scroll-mt-(--agenda-inset)">
            {list}
          </div>
        </Panes>
      ) : (
        <Tabs value={tab} onValueChange={(next) => setTab(next as AgendaTab)} inert={picking}>
          {tabs}
          <div className="-mx-4 sm:-mx-6">
            <PinnedRow covered={picking}>
              <div className="mx-auto w-full max-w-5xl pt-2 sm:px-4">
                <DateStrip weeks={weeks} {...position} />
              </div>
            </PinnedRow>
          </div>
          <TabsContent value={tab} className="[--agenda-inset:7rem]" {...swipe}>
            {/* A pixel less than the strip is tall, so that back at the start
                of the list the strip is pinned and not half a tab over it. */}
            <div ref={listRef} className="scroll-mt-[6.4375rem] space-y-3 pt-3">
              {student && (
                <InputChip
                  leading={<Monogram name={student.name} className="size-6 text-xs" />}
                  removeLabel={`Quitar el filtro por ${student.name}`}
                  onRemove={() => setStudentId(null)}
                >
                  {student.name}
                </InputChip>
              )}
              <div>{list}</div>
            </div>
          </TabsContent>
        </Tabs>
      )}
      {picking && (
        <StudentPicker
          ref={pickerRef}
          students={students}
          studentId={studentId}
          onSelect={setStudentId}
          onClose={leaveSearch}
        />
      )}

      <ClassDetail
        record={opened}
        classes={classes}
        now={now}
        onClose={() => setOpenId(null)}
        onEdit={openForm}
        onDelete={(record) => {
          setOpenId(null)
          setDeleting(record)
        }}
      />
      <DeleteClassDialog
        record={deleting}
        classes={classes}
        onClose={() => setDeleting(null)}
      />
      <ClassForm
        open={form.open}
        editing={form.editing}
        classes={classes}
        onOpenChange={(open) => setForm((curr) => ({ ...curr, open }))}
        onSaved={showSaved}
      />
      <Fab icon={AddIcon} label="Agendar clase" onClick={() => openForm(null)} />
    </PageContainer>
  )
}

/** The calendar and the students on one side, the agenda on the other, each
 *  scrolling by itself. */
function Panes({
  tab,
  onTabChange,
  bar,
  tabs,
  sidebar,
  children,
}: {
  tab: AgendaTab
  onTabChange: (tab: AgendaTab) => void
  /** Above both. */
  bar?: React.ReactNode
  tabs: React.ReactNode
  sidebar: React.ReactNode
  children: React.ReactNode
}) {
  const [ref, style] = usePaneHeight()
  return (
    <>
      {bar}
      <div
        ref={ref}
        style={style}
        className="mt-2 grid grid-cols-[17.5rem_minmax(0,1fr)] gap-6 lg:gap-8"
      >
        <aside
          aria-label="Calendario y alumnos"
          className="-ml-3 min-h-0 overflow-y-auto pb-6 pl-3"
        >
          {sidebar}
        </aside>
        <Tabs
          value={tab}
          onValueChange={(next) => onTabChange(next as AgendaTab)}
          className="min-h-0"
        >
          {tabs}
          <TabsContent
            value={tab}
            data-agenda-scroller
            className="min-h-0 overflow-y-auto overscroll-contain rounded-2xl pt-2 pb-6 [--agenda-inset:0.5rem] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {children}
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}

/** The page takes the focus back, and the phone puts its keyboard away. */
function leaveSearch() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  document.getElementById("contenido")?.focus({ preventScroll: true })
}
