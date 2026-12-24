// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import * as React from "react"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { Toaster, toast } from "sonner"

import { ClassForm } from "@/components/class/class-form"
import type { ClassRecord, CreateClassPackageInput } from "@/lib/classes"
import { normalizeName, type PlayerRecord } from "@/lib/players"

// ---------- Mocks ----------

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ user: { uid: "owner-1" }, loading: false }),
}))

function makePlayer(id: string, name: string, ownerId = "owner-1"): PlayerRecord {
  return {
    id,
    ownerId,
    name,
    nameLower: normalizeName(name),
    linkedUid: null,
    invitedEmail: null,
    invitedAt: null,
    createdAt: 0,
    updatedAt: 0,
  }
}

const ROSTER = [
  makePlayer("id-ana", "Ana"),
  makePlayer("id-bruno", "Bruno"),
  makePlayer("id-hugo-otro-club", "Hugo", "owner-2"),
]
vi.mock("@/hooks/use-players", () => ({
  usePlayers: () => ({ players: ROSTER, hydrated: true }),
}))

vi.mock("@/lib/firebase", () => ({ db: {} }))
vi.mock("firebase/firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("firebase/firestore")>()),
  collection: () => ({}),
  doc: () => ({ id: "gen-1" }),
}))

const createClassPackage = vi.fn(async (input: CreateClassPackageInput) =>
  [...input.startsAt].map((startsAt) => makeClass({ startsAt, students: input.students })),
)
const updateClass = vi.fn(async () => undefined)
vi.mock("@/lib/classes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/classes")>()),
  createClassPackage: (input: CreateClassPackageInput) => createClassPackage(input),
  updateClass: (...args: Parameters<typeof updateClass>) => updateClass(...args),
}))

const createPlayer = vi.fn(async () => undefined)
vi.mock("@/lib/players", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/players")>()),
  createPlayer: (...args: Parameters<typeof createPlayer>) => createPlayer(...args),
}))

// ---------- Helpers ----------

const at = (day: string, time: string) => new Date(`${day}T${time}:00`).getTime()

function makeClass(overrides: Partial<ClassRecord> = {}): ClassRecord {
  return {
    id: "c1",
    ownerId: "owner-1",
    startsAt: at("2026-12-28", "10:00"),
    durationMin: 60,
    students: [{ id: "id-ana", name: "Ana" }],
    packageId: "pack",
    packageType: "pack3",
    sessionIndex: 1,
    sessionCount: 3,
    status: "scheduled",
    location: null,
    notes: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

const onOpenChange = vi.fn()
const onSaved = vi.fn()

const Page = React.createContext<React.ReactNode>(null)
const PageSlot = () => React.useContext(Page)

function renderForm(props: Partial<React.ComponentProps<typeof ClassForm>> = {}) {
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      { path: "/pozos", element: <p>Los pozos</p> },
      { path: "/clases", element: <PageSlot /> },
    ],
    { initialEntries: ["/pozos", "/clases"] },
  )
  const ui = (more: typeof props = {}) => (
    <Page
      value={
        <ClassForm
          open
          onOpenChange={onOpenChange}
          onSaved={onSaved}
          classes={[]}
          {...props}
          {...more}
        />
      }
    >
      <RouterProvider router={router} />
      <Toaster />
    </Page>
  )
  const { rerender } = render(ui())
  return { user, router, update: (more: typeof props) => rerender(ui(more)) }
}

const day = (name: RegExp) => screen.getByRole("button", { name })
const submit = () => screen.getByRole("button", { name: /^(Agendar|Guardar)/ })

async function chooseStudent(user: UserEvent, field: string, name: string) {
  await user.click(screen.getByRole("button", { name: field }))
  await user.type(await screen.findByRole("combobox"), name)
  await user.click(await screen.findByRole("option", { name: new RegExp(name) }))
}

beforeEach(() => {
  // Only the clock: user-event needs the timers to run.
  vi.useFakeTimers({ now: at("2026-12-23", "12:20"), toFake: ["Date"] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  toast.dismiss()
})

// ---------- Tests ----------

describe("booking", () => {
  it("books the package on the marked days, with one time for all of them", async () => {
    const { user } = renderForm()
    await user.click(screen.getByRole("radio", { name: "Pack de 3" }))
    await chooseStudent(user, "Alumno de la clase", "Ana")
    await user.click(day(/^Lunes 4 de enero/))
    await user.click(day(/^Lunes 28 de diciembre/))
    await user.click(day(/^Miércoles 30 de diciembre/))
    expect(screen.getByText("3 de 3")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Hora de la clase del mié 30 dic: 13:00" }))
    await user.click(await screen.findByRole("button", { name: "10:30" }))
    await user.type(screen.getByLabelText("Notas (opcional)"), "Volea")
    await user.click(submit())

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(createClassPackage).toHaveBeenCalledWith({
      ownerId: "owner-1",
      students: [{ id: "id-ana", name: "Ana" }],
      packageType: "pack3",
      startsAt: [
        at("2026-12-28", "10:30"),
        at("2026-12-30", "10:30"),
        at("2027-01-04", "10:30"),
      ],
      notes: "Volea",
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(await screen.findByText("3 clases agendadas")).toBeInTheDocument()
  })

  it("changes one day's time without touching the others when told so", async () => {
    const { user } = renderForm()
    await user.click(screen.getByRole("radio", { name: "Pack de 3" }))
    await user.click(day(/^Lunes 28 de diciembre/))
    await user.click(day(/^Miércoles 30 de diciembre/))
    await user.click(screen.getByRole("button", { name: /^Hora de la clase del lun 28 dic/ }))
    await user.click(await screen.findByRole("switch", { name: "Usar en los 2 días" }))
    await user.click(screen.getByRole("button", { name: "10:30" }))

    expect(
      await screen.findByRole("button", { name: "Hora de la clase del lun 28 dic: 10:30" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Hora de la clase del mié 30 dic: 13:00" }),
    ).toBeInTheDocument()
  })

  it("says what is missing and goes there, instead of a dead button", async () => {
    const { user } = renderForm()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    await user.click(submit())
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
      "Elegí un alumno",
      "Marcá el día",
    ])
    expect(screen.getByRole("button", { name: "Alumno de la clase" })).toHaveFocus()

    await chooseStudent(user, "Alumno de la clase", "Ana")
    await user.click(submit())
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual(["Marcá el día"])
    expect(day(/^Hoy, Miércoles 23 de diciembre/)).toHaveFocus()
    expect(createClassPackage).not.toHaveBeenCalled()
  })

  it("refuses another day once the package is full, and says why", async () => {
    const { user } = renderForm()
    await user.click(screen.getByRole("radio", { name: "Pack de 3" }))
    for (const name of [/^Lunes 28/, /^Martes 29/, /^Miércoles 30/, /^Jueves 31/]) {
      await user.click(day(name))
    }
    expect(await screen.findByText(/^Ya marcaste los 3 días/)).toBeInTheDocument()
    expect(day(/^Lunes 28.*seleccionado/)).toBeInTheDocument()
    expect(day(/^Jueves 31/)).not.toHaveAccessibleName(/seleccionado/)

    await user.click(screen.getByRole("radio", { name: "Individual" }))
    expect(screen.getAllByRole("button", { name: /^Quitar/ })).toHaveLength(1)
    expect(screen.getByRole("button", { name: "Quitar el lun 28 dic" })).toBeInTheDocument()
  })

  it("doesn't offer days that are gone", () => {
    renderForm()
    expect(day(/^Martes 22 de diciembre/)).toBeDisabled()
    expect(day(/^Hoy, Miércoles 23 de diciembre/)).toBeEnabled()
    expect(screen.getByRole("button", { name: "Ir al mes anterior" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  it("creates a typed student, even with a namesake in another club", async () => {
    const { user } = renderForm()
    await user.click(screen.getByRole("button", { name: "Alumno de la clase" }))
    await user.type(await screen.findByRole("combobox"), "Hugo")
    await user.click(await screen.findByRole("option", { name: /Crear/ }))
    await user.click(day(/^Lunes 28 de diciembre/))
    await user.click(submit())

    await waitFor(() => expect(createClassPackage).toHaveBeenCalled())
    expect(createPlayer).toHaveBeenCalledWith({ id: "gen-1", ownerId: "owner-1", name: "Hugo" })
    expect(createClassPackage.mock.calls[0][0].students).toEqual([{ id: "gen-1", name: "Hugo" }])
  })

  it("warns about a class at the same time, and still lets it through", async () => {
    const taken = makeClass({
      startsAt: at("2026-12-28", "12:30"),
      students: [{ id: "id-bruno", name: "Bruno" }],
    })
    const { user } = renderForm({ classes: [taken] })
    await chooseStudent(user, "Alumno de la clase", "Ana")
    await user.click(day(/^Lunes 28 de diciembre, 1 clase/))
    expect(screen.getByText("A esa hora tenés clase con Bruno")).toBeInTheDocument()
    await user.click(submit())
    await waitFor(() => expect(createClassPackage).toHaveBeenCalled())
  })
})

describe("without a connection", () => {
  // Only what the waiting takes, so that user-event and the toasts go on.
  function hurry() {
    const real = window.setTimeout
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void, ms?: number) =>
      real(fn, ms === 5000 ? 20 : ms)) as typeof setTimeout)
  }
  afterEach(() => {
    vi.restoreAllMocks()
  })

  async function bookAna(user: UserEvent) {
    await chooseStudent(user, "Alumno de la clase", "Ana")
    await user.click(day(/^Lunes 28 de diciembre/))
    hurry()
    await user.click(submit())
  }

  it("lets go of the form, and says it is saved once it is", async () => {
    let land = (_: ClassRecord[]) => {}
    createClassPackage.mockImplementationOnce(() => new Promise((resolve) => (land = resolve)))
    const { user } = renderForm()
    await bookAna(user)
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(await screen.findByText("La clase todavía no se guardó")).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText("Clase agendada")).not.toBeInTheDocument()

    await act(async () => land([makeClass()]))
    expect(await screen.findByText("Clase agendada")).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByText("La clase todavía no se guardó")).not.toBeInTheDocument(),
    )
  })

  it("still tells of a class refused later", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    let refuse = (_: Error) => {}
    createClassPackage.mockImplementationOnce(() => new Promise((_, reject) => (refuse = reject)))
    const { user } = renderForm()
    await bookAna(user)
    await screen.findByText("La clase todavía no se guardó")
    await act(async () => refuse(new Error("permission-denied")))
    expect(await screen.findByText("No se pudo agendar la clase")).toBeInTheDocument()
  })

  it("queues the class without waiting for a student just created", async () => {
    createPlayer.mockImplementationOnce(() => new Promise(() => {}))
    const { user } = renderForm()
    await user.click(screen.getByRole("button", { name: "Alumno de la clase" }))
    await user.type(await screen.findByRole("combobox"), "Hugo")
    await user.click(await screen.findByRole("option", { name: /Crear/ }))
    await user.click(day(/^Lunes 28 de diciembre/))
    await user.click(submit())
    await waitFor(() => expect(createClassPackage).toHaveBeenCalled())
    expect(onSaved).not.toHaveBeenCalled()
  })
})

describe("editing", () => {
  it("moves the class to the tapped day at its time, and offers to undo it", async () => {
    const editing = makeClass({ startsAt: at("2026-12-28", "10:15"), notes: "Volea" })
    const { user } = renderForm({ editing, classes: [editing] })
    expect(screen.queryByRole("radiogroup", { name: "Paquete" })).not.toBeInTheDocument()
    await user.click(day(/^Miércoles 30 de diciembre/))
    await user.click(submit())

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(updateClass).toHaveBeenCalledWith("c1", {
      startsAt: at("2026-12-30", "10:15"),
      students: [{ id: "id-ana", name: "Ana" }],
      notes: "Volea",
    })
    await user.click(await screen.findByRole("button", { name: "Deshacer" }))
    expect(updateClass).toHaveBeenLastCalledWith("c1", {
      startsAt: at("2026-12-28", "10:15"),
      students: [{ id: "id-ana", name: "Ana" }],
      notes: "Volea",
    })
  })

  it("keeps a time off the half hour among the ones to choose", async () => {
    const editing = makeClass({ startsAt: at("2026-12-28", "10:15") })
    const { user } = renderForm({ editing })
    await user.click(screen.getByRole("button", { name: /^Hora de la clase/ }))
    const morning = await screen.findByRole("group", { name: "Mañana" })
    expect(within(morning).getByRole("button", { name: "10:15" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })

  it("can go back to the day a past class had", async () => {
    const { user } = renderForm({ editing: makeClass({ startsAt: at("2026-12-21", "10:00") }) })
    await user.click(day(/^Lunes 21 de diciembre/))
    expect(screen.getByText("Tocá el día de la clase")).toBeInTheDocument()
    expect(day(/^Martes 22 de diciembre/)).toBeDisabled()
    await user.click(day(/^Lunes 21 de diciembre/))
    expect(
      screen.getByRole("button", { name: "Hora de la clase del lun 21 dic: 10:00" }),
    ).toBeInTheDocument()
  })

  it("keeps the time when the day is unmarked before choosing another", async () => {
    const { user } = renderForm({ editing: makeClass({ startsAt: at("2026-12-28", "17:15") }) })
    expect(screen.queryByRole("button", { name: /^Quitar el/ })).not.toBeInTheDocument()
    await user.click(day(/^Lunes 28 de diciembre/))
    await user.click(day(/^Miércoles 30 de diciembre/))
    expect(
      screen.getByRole("button", { name: "Hora de la clase del mié 30 dic: 17:15" }),
    ).toBeInTheDocument()
  })
})

describe("leaving", () => {
  it("closes at once when there is nothing to lose", async () => {
    const { user } = renderForm()
    await user.click(screen.getByRole("radio", { name: "Pack de 5" }))
    await user.click(screen.getByRole("button", { name: "Cancelar" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("asks first when there is", async () => {
    const { user } = renderForm()
    await user.click(day(/^Lunes 28 de diciembre/))
    await user.click(screen.getByRole("button", { name: "Cancelar" }))
    expect(onOpenChange).not.toHaveBeenCalled()
    await user.click(await screen.findByRole("button", { name: "Descartar" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("asks first when it is the back gesture, too", async () => {
    const { user, router } = renderForm()
    await user.type(screen.getByLabelText("Notas (opcional)"), "Volea")
    await act(() => router.navigate(-1))
    expect(await screen.findByText("¿Descartar la clase?")).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/clases")

    await user.click(screen.getByRole("button", { name: "Seguir editando" }))
    expect(screen.getByLabelText("Notas (opcional)")).toHaveValue("Volea")

    await act(() => router.navigate(-1))
    await user.click(await screen.findByRole("button", { name: "Descartar" }))
    expect(await screen.findByText("Los pozos")).toBeInTheDocument()
  })

  it("goes back without asking when nothing was filled in", async () => {
    const { router } = renderForm()
    await act(() => router.navigate(-1))
    expect(screen.getByText("Los pozos")).toBeInTheDocument()
  })

  it("starts clean the next time it opens", async () => {
    const { user, update } = renderForm()
    await user.click(day(/^Lunes 28 de diciembre/))
    update({ open: false })
    update({ open: true })
    expect(screen.queryByRole("button", { name: /^Quitar/ })).not.toBeInTheDocument()
  })
})
