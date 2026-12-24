// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, parsePath, RouterProvider } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { GroupRecord } from "@/lib/groups"
import {
  DEFAULT_CONFIG,
  beginPlay,
  createPozo,
  getCurrentMatches,
  recordMatchResult,
  startPozo,
} from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"
import { normalizeName } from "@/lib/players"

const { auth, data, sync, createGroup, removePozo, toast } = vi.hoisted(() => ({
  auth: { user: { uid: "owner-1" }, isAdmin: true, isSuperAdmin: false },
  data: {
    pozos: [] as unknown[],
    groups: [] as unknown[],
    hydrated: true,
    unavailable: false,
  },
  sync: vi.fn(),
  createGroup: vi.fn(),
  removePozo: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => auth }))
vi.mock("@/hooks/use-pozos", () => ({
  usePozos: () => ({
    pozos: data.pozos,
    hydrated: data.hydrated,
    unavailable: data.unavailable,
  }),
}))
vi.mock("@/hooks/use-groups", () => ({
  useGroups: () => ({
    groups: data.groups,
    hydrated: data.hydrated,
    unavailable: data.unavailable,
  }),
}))
vi.mock("@/hooks/use-linked-uids-sync", () => ({ useLinkedUidsSync: sync }))
vi.mock("@/lib/firebase", () => ({ db: {}, auth: {} }))
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<typeof import("firebase/firestore")>()),
  collection: () => ({}),
  doc: () => ({ id: "group-id" }),
}))
vi.mock("@/lib/groups", async (original) => ({
  ...(await original<typeof import("@/lib/groups")>()),
  createGroup,
}))
vi.mock("@/lib/storage", () => ({ removePozo }))
vi.mock("sonner", () => ({ toast }))

import { PozosPage } from "./pozos"

const NOW = new Date(2026, 11, 23, 20).getTime()
const MINUTE = 60_000
const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }))

function draft(name: string, ownerId = "owner-1"): Pozo {
  return createPozo({ name, ownerId, players, config: DEFAULT_CONFIG })
}

function playing(name: string, ownerId = "owner-1", startedAt = NOW - MINUTE): Pozo {
  return beginPlay(startPozo(draft(name, ownerId), startedAt), startedAt)
}

function withFullRound(pozo: Pozo): Pozo {
  return getCurrentMatches(pozo).reduce((p, m) => recordMatchResult(p, m.id, 6, 4), pozo)
}

function group(name: string, ownerId = "owner-1"): GroupRecord {
  const nameLower = normalizeName(name)
  const id = nameLower.replaceAll(" ", "-")
  return { id, ownerId, name, nameLower, createdAt: 0, updatedAt: 0 }
}

function renderPage(url = "/pozos") {
  // The search is remembered per visit, and a visit is known by its key.
  const visit = { ...parsePath(url), key: crypto.randomUUID() }
  const router = createMemoryRouter(
    [
      { path: "/pozos", element: <PozosPage /> },
      { path: "*", element: <p>Otra página</p> },
    ],
    { initialEntries: [visit] },
  )
  const { unmount } = render(<RouterProvider router={router} />)
  return { router, unmount }
}

const url = ({ router }: ReturnType<typeof renderPage>) =>
  router.state.location.pathname + router.state.location.search
const section = (name: string) => screen.getByRole("region", { name })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(Date, "now").mockReturnValue(NOW)
  Object.assign(auth, { user: { uid: "owner-1" }, isAdmin: true, isSuperAdmin: false })
  Object.assign(data, { pozos: [], groups: [], hydrated: true, unavailable: false })
  createGroup.mockResolvedValue(undefined)
  removePozo.mockResolvedValue(undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe("the pozos on the home page", () => {
  it("shows who is on court first, then the drafts, and leaves out the finished ones", () => {
    data.pozos = [
      draft("Parejas del sábado"),
      playing("Pozo del martes"),
      { ...playing("Pozo de noviembre"), status: "finished" },
    ]
    renderPage()

    const card = within(section("En juego")).getByRole("article")
    expect(within(card).getByRole("link", { name: "Pozo del martes" })).toHaveAttribute(
      "href",
      `/pozos/${(data.pozos[1] as Pozo).id}`,
    )
    expect(card).toHaveTextContent("Ronda 1 de 7 · 2 canchas")
    expect(card).toHaveTextContent("Faltan 2 resultados")
    // Each round lasts 12:08 and one minute of it is gone.
    expect(within(card).getByRole("timer")).toHaveTextContent("11:08")

    const drafts = section("Sin empezar")
    expect(within(drafts).getByRole("link", { name: /Parejas del sábado/ })).toHaveTextContent(
      "Americano · 8 jugadores",
    )
    expect(screen.queryByText("Pozo de noviembre")).not.toBeInTheDocument()
  })

  it("keeps the countdown running, but nothing ticks without one", () => {
    // Fake timers would leave the menus without animation frames in the next
    // tests, so the page's own clocks are found and run by hand.
    const interval = vi.spyOn(window, "setInterval")
    const clocks = () => interval.mock.calls.filter(([, ms]) => Number(ms) >= 1000)

    data.pozos = [draft("Parejas del sábado")]
    renderPage().unmount()
    expect(clocks()).toEqual([])

    data.pozos = [playing("Pozo del martes")]
    renderPage()
    expect(screen.getByRole("timer")).toHaveTextContent("11:08")
    vi.mocked(Date.now).mockReturnValue(NOW + 3000)
    act(() => clocks().forEach(([tick]) => (tick as () => void)()))
    expect(screen.getByRole("timer")).toHaveTextContent("11:05")
  })

  it("doesn't leave a pozo nobody finished among the ones on court", () => {
    data.pozos = [playing("Pozo viejo", "owner-1", NOW - 48 * 60 * MINUTE)]
    renderPage()
    expect(screen.queryByRole("region", { name: "En juego" })).not.toBeInTheDocument()
    expect(within(section("Sin terminar")).getByRole("link")).toHaveTextContent("Pozo viejo")
  })

  it("asks to go on only whoever can", () => {
    data.pozos = [withFullRound(playing("Pozo del martes", "owner-9"))]
    renderPage()
    expect(screen.getByRole("article")).toHaveTextContent("Lista para avanzar")
  })

  it("just tells a player that the round is complete", () => {
    auth.isAdmin = false
    data.pozos = [withFullRound(playing("Pozo del martes", "owner-9"))]
    renderPage()
    expect(screen.getByRole("article")).toHaveTextContent("Ronda completa")
  })

  it("deletes from the menu, after asking", async () => {
    vi.restoreAllMocks()
    const user = userEvent.setup()
    const pozo = draft("Pozo del martes")
    data.pozos = [pozo]
    renderPage()
    await user.click(screen.getByRole("button", { name: "Más opciones de Pozo del martes" }))
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar pozo" }))
    expect(removePozo).not.toHaveBeenCalled()

    const dialog = await screen.findByRole("dialog", { name: "¿Eliminar pozo?" })
    await user.click(within(dialog).getByRole("button", { name: "Eliminar pozo" }))
    expect(removePozo).toHaveBeenCalledWith(pozo.id)
  })

  it("lets a player delete their own pozos and nobody else's, and create none", () => {
    auth.isAdmin = false
    data.pozos = [playing("De Marce", "owner-9"), draft("De Sofi", "owner-9"), draft("Mío")]
    renderPage()
    expect(
      screen.getAllByRole("button", { name: /^Más opciones de/ }).map((b) => b.ariaLabel),
    ).toEqual(["Más opciones de Mío"])
    expect(screen.queryByRole("link", { name: "Nuevo pozo" })).not.toBeInTheDocument()
  })

  it("doesn't say that there is nothing on when it couldn't be read", () => {
    data.unavailable = true
    renderPage()
    expect(screen.getByText("No pudimos cargar tus pozos")).toBeVisible()
    expect(screen.queryByText("No hay pozos en juego")).not.toBeInTheDocument()
  })

  it("points to the history when there is nothing on, in the reader's terms", () => {
    renderPage()
    expect(screen.getByText("No hay pozos en juego")).toBeVisible()
    expect(screen.getByRole("link", { name: "Ver historial" })).toHaveAttribute(
      "href",
      "/historial",
    )
    expect(screen.getByRole("link", { name: "Nuevo pozo" })).toHaveAttribute("href", "/pozos/nuevo")
  })

  it("doesn't tell a player to create one", () => {
    auth.isAdmin = false
    renderPage()
    expect(screen.getByText("No estás en ningún pozo")).toBeVisible()
    expect(screen.getByRole("link", { name: "Ver historial" })).toBeVisible()
    expect(screen.queryByText(/Nuevo pozo/)).not.toBeInTheDocument()
  })

  it("waits for the pozos before saying there are none", () => {
    data.hydrated = false
    renderPage()
    expect(screen.queryByText("No hay pozos en juego")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Cargando pozos")).toBeInTheDocument()
  })

  it("repairs the access of players who linked their account later", () => {
    data.pozos = [draft("Parejas del sábado")]
    renderPage()
    expect(sync).toHaveBeenCalledWith(data.pozos)
  })
})

function onPhone() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query === "(max-width: 39.99rem)",
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  )
}

describe("the search in the top bar", () => {
  const search = () => screen.getByRole("searchbox", { name: "Buscar pozos y grupos" })
  const type = (value: string) => fireEvent.change(search(), { target: { value } })

  it("filters both tabs, whatever the accents, and lasts while changing tab", async () => {
    data.pozos = [draft("Parejas del sábado"), draft("Pozo del martes")]
    data.groups = [group("Sábados"), group("Martes noche")]
    renderPage()
    type("SABADO")
    expect(screen.getByRole("link", { name: /Parejas del sábado/ })).toBeVisible()
    expect(screen.queryByRole("link", { name: /Pozo del martes/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("tab", { name: "Grupos" }))
    expect(await screen.findByRole("link", { name: /Sábados/ })).toBeVisible()
    expect(screen.queryByRole("link", { name: /Martes noche/ })).not.toBeInTheDocument()
    expect(search()).toHaveValue("SABADO")
    expect(screen.getAllByRole("searchbox")).toHaveLength(1)
  })

  it("with no match, goes on in the history, where the finished ones are", async () => {
    data.pozos = [draft("Parejas del sábado"), { ...draft("Pozo de junio"), status: "finished" }]
    const page = renderPage()
    type("junio")
    expect(screen.getByText("Ningún pozo en juego coincide")).toBeVisible()
    fireEvent.click(screen.getAllByRole("button", { name: "Borrar búsqueda" }).at(-1)!)
    expect(screen.getByRole("link", { name: /Parejas del sábado/ })).toBeVisible()

    type("junio")
    fireEvent.click(screen.getByRole("link", { name: "Buscar en el historial" }))
    await waitFor(() => expect(url(page)).toBe("/historial?q=junio"))
  })
})

describe("the tab", () => {
  it("lives in the URL without filling the history", async () => {
    data.groups = [group("Martes noche")]
    const page = renderPage()
    fireEvent.click(screen.getByRole("tab", { name: "Grupos" }))
    await waitFor(() => expect(url(page)).toBe("/pozos?ver=grupos"))
    expect(page.router.state.historyAction).toBe("REPLACE")

    fireEvent.click(screen.getByRole("tab", { name: "Pozos" }))
    await waitFor(() => expect(url(page)).toBe("/pozos"))
  })

  it("is still on the groups after opening one and coming back", async () => {
    data.groups = [group("Martes noche")]
    const page = renderPage("/pozos?ver=grupos")
    fireEvent.click(screen.getByRole("link", { name: /Martes noche/ }))
    expect(await screen.findByText("Otra página")).toBeVisible()
    expect(url(page)).toBe("/pozos/grupos/martes-noche")

    await act(() => page.router.navigate(-1))
    expect(screen.getByRole("tab", { name: "Grupos" })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("link", { name: /Martes noche/ })).toBeVisible()
  })
})

describe("the groups", () => {
  const rows = () => screen.getAllByRole("listitem").map((li) => li.textContent)

  it("says something useful about each one", () => {
    const pozo = { ...playing("Pozo del martes"), groupId: "martes-noche" }
    data.pozos = [pozo, { ...pozo, id: "2", status: "finished", finishedAt: NOW }]
    data.groups = [group("Martes noche"), group("Liga interna", "owner-9")]
    auth.isSuperAdmin = true
    renderPage("/pozos?ver=grupos")
    expect(rows()).toEqual([
      "Martes noche2 pozos · en juego ahora",
      "Liga internaDe otro organizador",
    ])
  })

  it("on a phone, has a search once they don't fit at a glance", () => {
    onPhone()
    const names = ["Lunes mediodía", "Damas", "Mixto", "Sábados", "Empresas", "Liga", "Copa", "Uno"]
    data.groups = names.map((n) => group(n))
    const few = renderPage("/pozos?ver=grupos")
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument()
    few.unmount()

    data.groups = [...names, "Dos"].map((n) => group(n))
    renderPage("/pozos?ver=grupos")
    const search = screen.getByRole("searchbox", { name: "Buscar grupo" })
    for (const value of ["mediodia", "MEDIODÍA"]) {
      fireEvent.change(search, { target: { value } })
      expect(rows()).toEqual(["Lunes mediodíaSin pozos tuyos"])
    }

    fireEvent.click(screen.getByRole("button", { name: "Borrar búsqueda" }))
    expect(search).toHaveValue("")
    expect(search).toHaveFocus()
    expect(rows()).toHaveLength(9)
    expect(screen.queryByRole("button", { name: "Borrar búsqueda" })).not.toBeInTheDocument()

    fireEvent.change(search, { target: { value: "zzz" } })
    expect(screen.getByText("Ningún grupo coincide")).toBeVisible()
    fireEvent.click(screen.getAllByRole("button", { name: "Borrar búsqueda" }).at(-1)!)
    expect(rows()).toHaveLength(9)
  })

  it("creates one, but never two with the same name", async () => {
    vi.restoreAllMocks()
    const user = userEvent.setup()
    data.groups = [group("Miércoles")]
    renderPage("/pozos?ver=grupos")
    await user.click(screen.getAllByRole("button", { name: "Nuevo grupo" })[0])
    const dialog = await screen.findByRole("dialog", { name: "Nuevo grupo" })
    const name = within(dialog).getByRole("textbox", { name: "Nombre del grupo" })
    const save = within(dialog).getByRole("button", { name: "Crear grupo" })

    await user.click(save)
    expect(name).toHaveAccessibleDescription("Ponele un nombre")
    await user.type(name, "miercoles")
    await user.click(save)
    expect(name).toHaveAccessibleDescription("Ya existe un grupo con ese nombre")
    expect(name).toBeInvalid()
    expect(createGroup).not.toHaveBeenCalled()

    await user.type(name, " noche ")
    await user.click(save)
    expect(createGroup).toHaveBeenCalledExactlyOnceWith({
      id: "group-id",
      ownerId: "owner-1",
      name: "miercoles noche",
    })
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(toast.success).toHaveBeenCalledWith("Grupo creado")
  })

  it("lets a name be typed while the groups load", async () => {
    vi.restoreAllMocks()
    const user = userEvent.setup()
    data.hydrated = false
    renderPage("/pozos?ver=grupos")
    expect(screen.queryByText("Todavía no tenés grupos")).not.toBeInTheDocument()
    await user.click(screen.getAllByRole("button", { name: "Nuevo grupo" })[0])
    expect(await screen.findByRole("dialog", { name: "Nuevo grupo" })).toBeVisible()
  })

  it("starts clean after giving up on a name", async () => {
    vi.restoreAllMocks()
    const user = userEvent.setup()
    renderPage("/pozos?ver=grupos")
    const open = () => user.click(screen.getAllByRole("button", { name: "Nuevo grupo" })[0])
    await open()
    await user.type(await screen.findByRole("textbox"), "{Enter}")
    expect(screen.getByRole("textbox")).toBeInvalid()
    await user.click(screen.getByRole("button", { name: "Cancelar" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

    await open()
    expect(await screen.findByRole("textbox")).toBeValid()
  })

  it("gives the name back if it couldn't be saved", async () => {
    vi.restoreAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    createGroup.mockRejectedValue(new Error("denied"))
    const user = userEvent.setup()
    renderPage("/pozos?ver=grupos")
    await user.click(screen.getAllByRole("button", { name: "Nuevo grupo" })[0])
    await user.type(await screen.findByRole("textbox"), "Liga interna{Enter}")
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se pudo crear el grupo"))
    expect(toast.success).not.toHaveBeenCalled()

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await user.click(screen.getAllByRole("button", { name: "Nuevo grupo" })[0])
    expect(await screen.findByRole("textbox")).toHaveValue("Liga interna")
  })

  it("offers a player nothing to create", () => {
    auth.isAdmin = false
    renderPage("/pozos?ver=grupos")
    expect(screen.getByText("Todavía no estás en ningún grupo")).toBeVisible()
    expect(screen.queryByRole("button", { name: "Nuevo grupo" })).not.toBeInTheDocument()
  })
})
