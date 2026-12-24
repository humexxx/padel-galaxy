// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { Toaster, toast } from "sonner"

import type { ClassRecord, ClassStatus } from "@/lib/classes"
import { ClasesPage } from "./clases"

// ---------- Mocks ----------

const { agenda } = vi.hoisted(() => ({
  agenda: { classes: [] as ClassRecord[], hydrated: true, unavailable: false },
}))
vi.mock("@/hooks/use-classes", () => ({ useClasses: () => agenda }))
vi.mock("@/hooks/use-players", () => ({ usePlayers: () => ({ players: [], hydrated: true }) }))
vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ user: { uid: "owner-1" }, loading: false }),
}))
vi.mock("@/lib/firebase", () => ({ db: {} }))

const setClassStatus = vi.fn<(id: string, status: ClassStatus) => Promise<void>>(
  async () => undefined,
)
const deleteClass = vi.fn<(id: string) => Promise<void>>(async () => undefined)
const deleteClassPackage = vi.fn<(id: string) => Promise<number>>(async () => 3)
vi.mock("@/lib/classes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/classes")>()),
  setClassStatus: (id: string, status: ClassStatus) => setClassStatus(id, status),
  deleteClass: (id: string) => deleteClass(id),
  deleteClassPackage: (id: string) => deleteClassPackage(id),
}))

const openIcs = vi.fn<(ics: string, filename: string) => "opened" | "downloaded">(
  () => "downloaded",
)
vi.mock("@/lib/calendar", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/calendar")>()),
  openIcs: (ics: string, filename: string) => openIcs(ics, filename),
}))

// ---------- Helpers ----------

const at = (day: string, time: string) => new Date(`${day}T${time}:00`).getTime()

const ANA = { id: "p1", name: "Ana" }
const BRUNO = { id: "p2", name: "Bruno" }

function makeClass(id: string, overrides: Partial<ClassRecord> = {}): ClassRecord {
  return {
    id,
    ownerId: "owner-1",
    startsAt: at("2026-12-28", "10:00"),
    durationMin: 60,
    students: [ANA],
    packageId: id,
    packageType: "individual",
    sessionIndex: 1,
    sessionCount: 1,
    status: "scheduled",
    location: null,
    notes: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

const PACK = [1, 2, 3].map((n) =>
  makeClass(`pack-${n}`, {
    startsAt: at(["2026-12-21", "2026-12-28", "2027-01-04"][n - 1], "10:00"),
    packageId: "pack",
    packageType: "pack3",
    sessionIndex: n,
    sessionCount: 3,
  }),
)

function renderPage(at = "/clases", container?: HTMLElement) {
  const router = createMemoryRouter([{ path: "/clases", element: <ClasesPage /> }], {
    initialEntries: [at],
  })
  render(
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>,
    { container },
  )
  return { user: userEvent.setup(), router }
}

const months = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent)
const days = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent)
// The card of a class leaves the agenda to the pointer alone: a screen reader
// stays in the card.
const events = () =>
  within(screen.getByRole("tabpanel", { hidden: true }))
    .queryAllByRole("listitem", { hidden: true })
    .map((li) => within(li).getAllByRole("button", { hidden: true })[0])
const tab = (name: RegExp) => screen.getByRole("tab", { name })

/** Answers media queries as a window of that size. */
function setWindow(width: number, height: number) {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    const limits = [...query.matchAll(/(min|max)-(width|height): ([\d.]+)(rem|px)/g)]
    const matches =
      limits.length > 0 &&
      limits.every(([, limit, side, value, unit]) => {
        const size = side === "width" ? width : height
        const bound = Number(value) * (unit === "rem" ? 16 : 1)
        return limit === "min" ? size >= bound : size <= bound
      })
    return {
      matches,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as MediaQueryList
  })
}

let watched: IntersectionObserverCallback | null = null

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        watched = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.useFakeTimers({ now: at("2026-12-23", "12:20"), toFake: ["Date"] })
  agenda.hydrated = true
  agenda.unavailable = false
  agenda.classes = [
    ...PACK,
    makeClass("bruno", { students: [BRUNO], startsAt: at("2026-12-28", "18:00") }),
    makeClass("cancelled", {
      students: [BRUNO],
      startsAt: at("2026-12-22", "18:00"),
      status: "cancelled",
    }),
  ]
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  toast.dismiss()
})

// ---------- Tests ----------

describe("the agenda", () => {
  it("goes day by day from today, and names each month", () => {
    renderPage()
    expect(months()).toEqual(["Diciembre", "Enero de 2027"])
    expect(days()).toEqual([
      expect.stringContaining("Hoy, Miércoles 23 de diciembre"),
      expect.stringContaining("Lunes 28 de diciembre"),
      expect.stringContaining("Lunes 4 de enero"),
    ])
    expect(screen.getByText("Hoy no tenés clases")).toBeInTheDocument()
    expect(events().map((e) => e.textContent)).toEqual([
      "Ana 10:00 a 11:00Clase 2 de 3",
      "Bruno 18:00 a 19:00",
      "Ana 10:00 a 11:00Clase 3 de 3",
    ])
    expect(tab(/^Próximas/)).toHaveAccessibleName("Próximas, 3 clases")
    expect(tab(/^Pasadas/)).toHaveAccessibleName("Pasadas, 2 clases")
  })

  it("tells a class that is on from one that is over and from a cancelled one", async () => {
    agenda.classes = [
      makeClass("now", { startsAt: at("2026-12-23", "12:00") }),
      makeClass("done", { startsAt: at("2026-12-23", "09:00"), status: "done" }),
      makeClass("off", { startsAt: at("2026-12-22", "09:00"), status: "cancelled" }),
    ]
    const { user } = renderPage()
    expect(events().map((e) => e.textContent)).toEqual(["Ana En curso hasta las 13:00"])
    expect(screen.getByRole("checkbox", { name: "Dada, clase de Ana" })).not.toBeChecked()

    await user.click(tab(/^Pasadas/))
    expect(events()[0]).toHaveTextContent("09:00 a 10:00")
    expect(screen.getByRole("checkbox", { name: "Dada, clase de Ana" })).toBeChecked()
    expect(events()[1]).toHaveTextContent("Cancelada")
  })

  it("leaves a cancelled class on its day until it would have ended", async () => {
    agenda.classes = [
      makeClass("on"),
      makeClass("off", {
        students: [BRUNO],
        startsAt: at("2026-12-26", "10:00"),
        status: "cancelled",
      }),
    ]
    const { user } = renderPage()
    expect(events().map((e) => e.textContent)).toEqual([
      "Bruno Cancelada10:00 a 11:00",
      "Ana 10:00 a 11:00",
    ])
    expect(tab(/^Próximas/)).toHaveAccessibleName("Próximas, 1 clase")
    expect(tab(/^Pasadas/)).toHaveAccessibleName("Pasadas, 0 clases")
    await user.click(screen.getByRole("button", { name: "Agregar 1 clase al calendario" }))
    expect(openIcs.mock.calls[0][0].match(/BEGIN:VEVENT/g)).toHaveLength(1)

    await user.click(tab(/^Pasadas/))
    expect(screen.getByText("Todavía no hay clases pasadas")).toBeInTheDocument()
  })

  it("goes to a day of the other list from the strip", async () => {
    const { user } = renderPage()
    const strip = screen.getByRole("group", { name: "Días" })
    expect(
      within(strip).getByRole("button", { name: "Martes 22 de diciembre, 1 clase" }),
    ).toBeEnabled()
    expect(
      within(strip).getByRole("button", { name: "Jueves 24 de diciembre, sin clases" }),
    ).toBeDisabled()

    await user.click(within(strip).getByRole("button", { name: /^Martes 22/ }))
    expect(tab(/^Pasadas/)).toHaveAttribute("aria-selected", "true")
    expect(within(strip).getByRole("button", { name: /^Martes 22/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })

  it("takes the focus to the day chosen with the keyboard, also in the other list", async () => {
    // The page's own scroller, which jsdom doesn't move.
    const main = document.body.appendChild(document.createElement("main"))
    main.scrollBy = () => undefined
    const { user } = renderPage(undefined, main)
    const [strip] = screen.getAllByRole("group", { name: "Días" })
    const heading = (name: RegExp) => screen.getByRole("heading", { level: 3, name })

    within(strip).getByRole("button", { name: /^Miércoles 23/ }).focus()
    await user.keyboard("{Enter}")
    expect(heading(/^Hoy, Miércoles 23/)).toHaveFocus()
    await user.tab()
    expect(events()[0]).toHaveFocus()

    within(strip).getByRole("button", { name: /^Martes 22/ }).focus()
    await user.keyboard("{Enter}")
    await waitFor(() => expect(heading(/^Martes 22/)).toHaveFocus())

    const tapped = within(strip).getByRole("button", { name: /^Lunes 21/ })
    await user.click(tapped)
    expect(tapped).toHaveFocus()
  })

  it("doesn't call it empty when it couldn't be read, and still books", async () => {
    Object.assign(agenda, { classes: [], unavailable: true })
    const { user } = renderPage()
    expect(screen.getByText("No pudimos cargar tus clases").closest("[role=status]")).toBeVisible()
    expect(screen.queryByText("No tenés clases agendadas")).not.toBeInTheDocument()
    await user.click(screen.getAllByRole("button", { name: "Agendar clase" })[0])
    expect(await screen.findByRole("dialog", { name: "Agendar clase" })).toBeInTheDocument()
  })

  it("says so when there is nothing yet, whatever is typed in the search", async () => {
    agenda.classes = []
    const { user } = renderPage()
    expect(screen.queryByRole("tab")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /al calendario$/ })).not.toBeInTheDocument()
    await user.type(screen.getByRole("searchbox"), "ana")
    expect(screen.getByText("No tenés clases agendadas")).toBeInTheDocument()
    expect(screen.getByText(/^Agendá la primera/)).toBeInTheDocument()
  })
})

describe("the filters", () => {
  it("finds a student without minding accents, and points to the other list", async () => {
    agenda.classes = [
      makeClass("a", { students: [{ id: "p9", name: "Martín" }] }),
      makeClass("b", { students: [BRUNO], startsAt: at("2026-12-21", "10:00") }),
    ]
    const { user } = renderPage()
    const search = screen.getByRole("searchbox", { name: "Buscar por alumno" })
    await user.type(search, "martin")
    expect(events()).toHaveLength(1)
    // Today's empty row is about the whole agenda, not about a student.
    expect(screen.queryByText("Hoy no tenés clases")).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, "bru")
    expect(screen.getByText("Ninguna clase coincide")).toBeInTheDocument()
    expect(screen.getByText("Entre las pasadas hay 1 clase.")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Borrar filtros" }))
    expect(search).toHaveValue("")
    expect(events()).toHaveLength(1)
  })

  it("keeps one student's classes, in both lists", async () => {
    const { user } = renderPage()
    const search = screen.getByRole("searchbox")
    await user.click(search)
    await user.click(screen.getByRole("button", { name: "Bruno, 2 clases" }))
    expect(search).not.toHaveFocus()
    expect(screen.queryByRole("button", { name: /^Ana, / })).not.toBeInTheDocument()
    expect(events().map((e) => e.textContent)).toEqual(["Bruno 18:00 a 19:00"])
    expect(tab(/^Próximas/)).toHaveAccessibleName("Próximas, 1 clase")
    expect(tab(/^Pasadas/)).toHaveAccessibleName("Pasadas, 1 clase")

    await user.click(screen.getByRole("button", { name: "Quitar el filtro por Bruno" }))
    expect(tab(/^Próximas/)).toHaveAccessibleName("Próximas, 3 clases")
    expect(screen.queryByRole("button", { name: /^Quitar el filtro/ })).not.toBeInTheDocument()
  })

  it("offers the students only until something is typed", async () => {
    const { user } = renderPage()
    const search = screen.getByRole("searchbox")
    await user.click(search)
    expect(screen.getByRole("button", { name: "Ana, 3 clases" })).toBeInTheDocument()
    await user.type(search, "b")
    expect(screen.queryByRole("button", { name: "Ana, 3 clases" })).not.toBeInTheDocument()
    await user.clear(search)
    await user.tab()
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("button", { name: "Ana, 3 clases" })).not.toBeInTheDocument()
  })
})

describe("the export", () => {
  it("hands over what is coming, as filtered", async () => {
    const { user } = renderPage()
    await user.click(screen.getByRole("button", { name: "Agregar 3 clases al calendario" }))
    expect(openIcs.mock.calls[0][0].match(/BEGIN:VEVENT/g)).toHaveLength(3)
    expect(await screen.findByText(/^Se descargaron 3 clases/)).toBeInTheDocument()

    await user.type(screen.getByRole("searchbox"), "bruno")
    await user.click(screen.getByRole("button", { name: "Agregar 1 clase al calendario" }))
    expect(openIcs.mock.calls[1][0].match(/BEGIN:VEVENT/g)).toHaveLength(1)
  })

  it("says why when nothing is coming", async () => {
    agenda.classes = [PACK[0]]
    const { user } = renderPage()
    await user.click(screen.getAllByRole("button", { name: "Agregar al calendario" })[0])
    expect(openIcs).not.toHaveBeenCalled()
    expect(await screen.findByText("No hay clases para agregar al calendario")).toBeInTheDocument()
  })
})

describe("one class", () => {
  it("shows everything about it, with its package", async () => {
    agenda.classes = PACK.map((c) =>
      c.id === "pack-2" ? { ...c, notes: "Trabajar volea", location: "Cancha 2" } : c,
    )
    const { user } = renderPage()
    await user.click(events()[0])
    const detail = await screen.findByRole("dialog", { name: "Ana" })
    expect(detail).toHaveTextContent("Lunes 28 de diciembre · 10:00 a 11:00")
    expect(detail).toHaveTextContent("Clase 2 de 3")
    expect(detail).toHaveTextContent("Las otras: lun 21 dic, lun 4 ene")
    expect(detail).toHaveTextContent("Cancha 2")
    expect(detail).toHaveTextContent("Trabajar volea")
  })

  it("is marked as taught from the agenda, and that can be undone", async () => {
    const { user } = renderPage()
    await user.click(tab(/^Pasadas/))
    await user.click(screen.getByRole("checkbox", { name: "Dada, clase de Ana" }))
    expect(setClassStatus).toHaveBeenCalledWith("pack-1", "done")
    expect(await screen.findByText("Clase marcada como dada")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Deshacer" }))
    expect(setClassStatus).toHaveBeenLastCalledWith("pack-1", "scheduled")
  })

  it("is cancelled and brought back from its detail", async () => {
    const { user } = renderPage()
    await user.click(events()[1])
    await user.click(await screen.findByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Cancelar clase" }))
    expect(setClassStatus).toHaveBeenCalledWith("bruno", "cancelled")
    expect(await screen.findByText("Clase cancelada")).toBeInTheDocument()

    await user.click(tab(/^Pasadas/))
    await user.click(events()[0])
    await user.click(await screen.findByRole("button", { name: "Reactivar clase" }))
    expect(setClassStatus).toHaveBeenLastCalledWith("cancelled", "scheduled")
    expect(await screen.findByText("Clase reactivada")).toBeInTheDocument()
  })

  it("stays as it was, and says so, when the change can't be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    setClassStatus.mockRejectedValueOnce(new Error("offline"))
    const { user } = renderPage()
    await user.click(events()[1])
    await user.click(await screen.findByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Cancelar clase" }))
    expect(await screen.findByText("No se pudo actualizar la clase")).toBeInTheDocument()
    expect(screen.queryByText("Clase cancelada")).not.toBeInTheDocument()
  })

  it("goes to the calendar alone or with its whole package", async () => {
    const { user } = renderPage()
    await user.click(events()[0])
    const detail = await screen.findByRole("dialog")
    await user.click(within(detail).getByRole("button", { name: "Agregar al calendario" }))
    await user.click(await screen.findByRole("button", { name: "El paquete completo (3 clases)" }))
    expect(openIcs.mock.calls[0][0].match(/BEGIN:VEVENT/g)).toHaveLength(3)

    await user.click(within(detail).getByRole("button", { name: "Agregar al calendario" }))
    await user.click(await screen.findByRole("button", { name: "Esta clase" }))
    expect(openIcs.mock.calls[1][0].match(/BEGIN:VEVENT/g)).toHaveLength(1)
  })

  it("leaves the cancelled ones of its package out of the calendar", async () => {
    agenda.classes = PACK.map((c) => (c.id === "pack-2" ? { ...c, status: "cancelled" } : c))
    const { user } = renderPage()
    await user.click(events()[0])
    const detail = await screen.findByRole("dialog", { name: "Ana" })
    expect(detail).toHaveTextContent("Cancelada")
    await user.click(within(detail).getByRole("button", { name: "Agregar al calendario" }))
    expect(screen.queryByRole("button", { name: "Esta clase" })).not.toBeInTheDocument()
    await user.click(
      await screen.findByRole("button", { name: "El paquete sin las canceladas (2 clases)" }),
    )
    expect(openIcs.mock.calls[0][0].match(/BEGIN:VEVENT/g)).toHaveLength(2)
  })

  it("counts what is left of a package that lost a class", async () => {
    agenda.classes = PACK.slice(0, 2)
    const { user } = renderPage()
    await user.click(events()[0])
    const detail = await screen.findByRole("dialog")
    await user.click(within(detail).getByRole("button", { name: "Agregar al calendario" }))
    await user.click(await screen.findByRole("button", { name: "El paquete completo (2 clases)" }))
    expect(openIcs.mock.calls[0][0].match(/BEGIN:VEVENT/g)).toHaveLength(2)

    await user.click(within(detail).getByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }))
    await screen.findByRole("button", { name: "Eliminar el paquete completo (2 clases)" })
  })

  it("asks about the class alone when it is the last of its package", async () => {
    agenda.classes = PACK.slice(1, 2)
    const { user } = renderPage()
    await user.click(events()[0])
    await user.click(await screen.findByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }))
    await screen.findByRole("button", { name: "Eliminar esta clase" })
    expect(screen.queryByRole("button", { name: /paquete/ })).not.toBeInTheDocument()
  })

  it("doesn't keep the question open while a delete waits for the signal", async () => {
    deleteClass.mockImplementationOnce(() => new Promise(() => {}))
    const { user } = renderPage()
    await user.click(events()[1])
    await user.click(await screen.findByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }))
    const real = window.setTimeout
    const hurried = vi.spyOn(globalThis, "setTimeout").mockImplementation(((
      fn: () => void,
      ms?: number,
    ) => real(fn, ms === 5000 ? 20 : ms)) as typeof setTimeout)
    onTestFinished(() => hurried.mockRestore())
    await user.click(await screen.findByRole("button", { name: "Eliminar esta clase" }))
    expect(await screen.findByText("Todavía no se eliminó")).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText("¿Eliminar clase?")).not.toBeInTheDocument())
    expect(screen.queryByText("Clase eliminada")).not.toBeInTheDocument()
  })

  it("is deleted alone or with its whole package, after asking", async () => {
    const { user } = renderPage()
    await user.click(events()[0])
    await user.click(await screen.findByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }))
    expect(deleteClass).not.toHaveBeenCalled()
    await user.click(
      await screen.findByRole("button", { name: "Eliminar el paquete completo (3 clases)" }),
    )
    expect(deleteClassPackage).toHaveBeenCalledWith("pack")
    expect(await screen.findByText("Paquete eliminado")).toBeInTheDocument()

    await user.click(events()[1])
    await user.click(await screen.findByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }))
    await user.click(await screen.findByRole("button", { name: "Eliminar esta clase" }))
    expect(deleteClass).toHaveBeenCalledWith("bruno")
  })

  it("opens in the form to be edited", async () => {
    const { user } = renderPage()
    await user.click(events()[1])
    await user.click(await screen.findByRole("button", { name: "Editar" }))
    const form = await screen.findByRole("dialog", { name: "Editar clase" })
    expect(within(form).getByRole("button", { name: "Alumno de la clase" })).toHaveTextContent(
      "Bruno",
    )
  })

  it("leaves the keyboard in the dialog that takes its place", async () => {
    // As in a browser, where the detail takes a moment to go away and the
    // form is already open by then.
    const leaving = [{ finished: new Promise((resolve) => setTimeout(resolve, 100)) }]
    Element.prototype.getAnimations = () => leaving as unknown as Animation[]
    onTestFinished(() => void Reflect.deleteProperty(Element.prototype, "getAnimations"))

    const { user } = renderPage()
    await user.click(events()[1])
    await user.click(await screen.findByRole("button", { name: "Editar" }))
    const form = await screen.findByRole("dialog", { name: "Editar clase" })
    await waitFor(() => expect(screen.getAllByRole("dialog", { hidden: true })).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(form).toContainElement(document.activeElement as HTMLElement)
  })
})

describe("the card of a class, with room for it", () => {
  it("gives way to another one, and goes away with its own class or Escape", async () => {
    const { user } = renderPage()
    await user.click(events()[0])
    await screen.findByRole("dialog", { name: "Ana" })
    await user.click(events()[1])
    await screen.findByRole("dialog", { name: "Bruno" })
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1))

    await user.click(events()[1])
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

    events()[1].focus()
    await user.keyboard("{Enter}")
    const card = await screen.findByRole("dialog", { name: "Bruno" })
    await waitFor(() => expect(card).toHaveFocus())
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(events()[1]).toHaveFocus())
  })

  it("leaves the focus on whatever was pressed to put it away", async () => {
    const { user } = renderPage()
    await user.click(events()[0])
    await screen.findByRole("dialog")
    await user.click(screen.getByRole("searchbox", { hidden: true }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(screen.getByRole("searchbox")).toHaveFocus()
  })

  it("goes away when its class is scrolled out of sight", async () => {
    const { user } = renderPage()
    await user.click(events()[0])
    await screen.findByRole("dialog")
    const entry = { isIntersecting: false, target: events()[0] }
    act(() => watched!([entry] as unknown as IntersectionObserverEntry[], null!))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })
})

describe("on a phone", () => {
  beforeEach(() => setWindow(390, 844))

  it("opens a class in a sheet, with a button at its foot only when something comes next", async () => {
    const { user } = renderPage()
    await user.click(events()[0])
    let detail = await screen.findByRole("dialog", { name: "Lunes 28 de diciembre" })
    expect(within(detail).getByRole("button", { name: "Editar" })).toBeInTheDocument()
    expect(within(detail).getByRole("button", { name: "Más opciones" })).toBeInTheDocument()
    expect(within(detail).queryByRole("button", { name: /^Marcar/ })).not.toBeInTheDocument()
    await user.click(within(detail).getByRole("button", { name: "Cancelar clase" }))
    expect(setClassStatus).toHaveBeenCalledWith("pack-2", "cancelled")

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await user.click(tab(/^Pasadas/))
    await user.click(events()[1])
    detail = await screen.findByRole("dialog", { name: "Lunes 21 de diciembre" })
    await user.click(within(detail).getByRole("button", { name: "Marcar como dada" }))
    expect(setClassStatus).toHaveBeenLastCalledWith("pack-1", "done")
  })

  it("skips the create button while the students lie over it", async () => {
    const { user } = renderPage()
    const create = document.querySelector("[data-slot=fab]")
    expect(create).not.toHaveAttribute("inert")
    await user.click(screen.getByRole("searchbox"))
    expect(create).toHaveAttribute("inert")
    await user.click(screen.getByRole("button", { name: "Bruno, 2 clases" }))
    expect(create).not.toHaveAttribute("inert")
  })
})

describe("on a wide window", () => {
  beforeEach(() => setWindow(1280, 800))

  it("moves month by month, and back to today", async () => {
    const { user } = renderPage()
    const next = screen.getByRole("button", { name: "Mes siguiente" })
    const pressed = () => screen.getByRole("gridcell", { selected: true })
    // jsdom measures nothing, and takes the last day for the one being read.
    await user.click(screen.getByRole("button", { name: "Hoy" }))
    expect(screen.getByRole("button", { name: "Mes anterior" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    await user.click(next)
    expect(pressed()).toHaveTextContent("4")
    expect(next).toHaveAttribute("aria-disabled", "true")

    await user.click(screen.getByRole("button", { name: "Hoy" }))
    expect(pressed()).toHaveTextContent("23")
    expect(next).not.toHaveAttribute("aria-disabled", "true")
  })
})

describe("/clases?nueva=1", () => {
  it("opens the form and leaves the address clean, as many times as asked", async () => {
    const { user, router } = renderPage("/clases?nueva=1")
    await screen.findByRole("dialog", { name: "Agendar clase" })
    expect(router.state.location.search).toBe("")

    await user.click(screen.getByRole("button", { name: "Cancelar" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await router.navigate("/clases?nueva=1")
    await screen.findByRole("dialog", { name: "Agendar clase" })
    expect(router.state.location.search).toBe("")
  })
})
