// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { Match, Pozo } from "@/lib/pozo/types"

const auth = { user: { uid: "me" }, isAdmin: false }
let pozos: Pozo[] = []
let hydrated = true
let known = true
let groupsHydrated = true
/** The player linked to the viewer's account. */
let me: { id: string } | null = null

const { removePozoMock } = vi.hoisted(() => ({
  removePozoMock: vi.fn<(id: string) => Promise<void>>(async () => undefined),
}))

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => auth }))
vi.mock("@/hooks/use-pozos", () => ({ usePozos: () => ({ pozos, hydrated, known }) }))
vi.mock("@/hooks/use-groups", () => {
  const groups = [{ id: "g1", name: "Martes noche" }]
  return {
    useGroups: () => ({ groups: groupsHydrated ? groups : [], hydrated: groupsHydrated }),
  }
})
vi.mock("@/hooks/use-players", () => ({ useMyPlayer: () => ({ player: me, hydrated: true }) }))
vi.mock("@/lib/storage", () => ({ removePozo: removePozoMock }))

import { HistorialPage } from "@/routes/historial"

const DAY = 24 * 60 * 60 * 1000

function pozo(id: string, patch: Partial<Pozo> = {}): Pozo {
  const players = ["Caro Sosa", "Juan Ruiz", "Lucía Gómez", "Martín Pérez"].map((name) => ({
    id: name,
    name,
  }))
  const [caro, juan, lucia, martin] = players.map((p) => p.id)
  const result: Match = {
    id: "m1",
    round: 1,
    court: 1,
    teamA: { playerA: caro, playerB: juan },
    teamB: { playerA: lucia, playerB: martin },
    gamesA: 6,
    gamesB: 2,
  }
  return {
    id,
    ownerId: "someone-else",
    name: `Pozo ${id}`,
    createdAt: 0,
    status: "finished",
    config: {
      courts: 1,
      matchesPerPlayer: 1,
      totalDurationMin: 90,
      warmupMin: 5,
      algorithm: "balanced",
      allowRepeatPairs: true,
    },
    players,
    matches: [result],
    currentRound: 1,
    totalRounds: 1,
    startedAt: null,
    warmupEndsAt: null,
    endsAt: null,
    finishedAt: Date.now() - DAY,
    ...patch,
  }
}

// The end of the list, as the browser would report it.
let reachEnd: (() => void) | null = null

class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    reachEnd = () =>
      callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
  }
  observe() {}
  disconnect() {
    reachEnd = null
  }
}

// What a visit remembers hangs from its history entry, and a memory router
// calls every first one "default".
let visits = 0

function renderPage(query = "") {
  const router = createMemoryRouter(
    [
      { path: "/historial", element: <main><HistorialPage /></main> },
      { path: "/pozos/:id", element: <p>el pozo</p> },
    ],
    { initialEntries: [{ pathname: "/historial", search: query, key: `visit-${visits++}` }] },
  )
  render(<RouterProvider router={router} />)
  return { router, user: userEvent.setup() }
}

const rows = () => screen.queryAllByRole("link", { name: /^Pozo / })
const search = () => screen.getByRole("searchbox")

beforeEach(() => {
  auth.isAdmin = false
  pozos = []
  hydrated = true
  known = true
  groupsHydrated = true
  me = null
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe("<HistorialPage />", () => {
  it("lists what was played, with who won, and a row opens its pozo", async () => {
    pozos = [pozo("1", { groupId: "g1" }), pozo("en juego", { status: "playing" })]
    const { user } = renderPage()
    expect(rows()).toHaveLength(1)
    expect(screen.getByText("Ganó Caro Sosa")).toBeVisible()

    await user.click(screen.getByRole("link", { name: "Pozo 1" }))
    expect(screen.getByText("el pozo")).toBeVisible()
  })

  it("tells a player how it went for them", () => {
    me = { id: "Lucía Gómez" }
    pozos = [
      pozo("perdido"),
      pozo("ganado", { matches: [{ ...pozo("x").matches[0], gamesA: 1 }] }),
      pozo("sin jugar", { players: [{ id: "a", name: "Ana" }], matches: [] }),
    ]
    renderPage()
    const row = (name: string) => screen.getByRole("link", { name }).closest("li")
    expect(row("Pozo perdido")).toHaveTextContent(/Ganó Caro Sosa.*Saliste 3°/)
    expect(row("Pozo ganado")).toHaveTextContent("Ganaste")
    expect(row("Pozo ganado")).not.toHaveTextContent("Saliste")
    expect(row("Pozo sin jugar")).not.toHaveTextContent("Saliste")
  })

  describe("deleting", () => {
    const menu = (name: string) =>
      screen.queryByRole("button", { name: `Más opciones de ${name}` })

    it("is only offered on the pozos the viewer may delete", () => {
      pozos = [pozo("ajeno"), pozo("propio", { ownerId: "me" })]
      renderPage()
      expect(menu("Pozo propio")).toBeVisible()
      expect(menu("Pozo ajeno")).toBeNull()
    })

    it("is offered on all of them to an admin", () => {
      auth.isAdmin = true
      pozos = [pozo("ajeno"), pozo("propio", { ownerId: "me" })]
      renderPage()
      expect(menu("Pozo propio")).toBeVisible()
      expect(menu("Pozo ajeno")).toBeVisible()
    })

    it("asks first", async () => {
      pozos = [pozo("1", { ownerId: "me" })]
      const { user } = renderPage()
      await user.click(menu("Pozo 1")!)
      await user.click(await screen.findByRole("menuitem", { name: "Eliminar pozo" }))
      const dialog = await screen.findByRole("dialog", { name: "¿Eliminar pozo?" })
      expect(dialog).toHaveTextContent("Pozo 1")
      expect(removePozoMock).not.toHaveBeenCalled()

      await user.click(within(dialog).getByRole("button", { name: "Eliminar pozo" }))
      await waitFor(() => expect(removePozoMock).toHaveBeenCalledWith("1"))
    })
  })

  it("finds a pozo by one of its players, and says where they finished", async () => {
    pozos = [
      pozo("1"),
      pozo("2", { players: [{ id: "a", name: "Ana" }, { id: "b", name: "Beto" }], matches: [] }),
    ]
    const { user } = renderPage()
    await user.type(search(), "lucia")
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(screen.getByText("Lucía Gómez, 3° puesto")).toBeVisible()
    expect(screen.getByRole("status")).toHaveTextContent("1 de 2 pozos")
  })

  it("no results: says so and offers the way out", async () => {
    pozos = [pozo("1")]
    const { user } = renderPage()
    await user.type(search(), "zzz")
    await screen.findByText("Ningún pozo coincide")
    await user.click(screen.getAllByRole("button", { name: "Borrar búsqueda" }).at(-1)!)
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(search()).toHaveValue("")
  })

  it("filters by group and clears the filters without losing the search", async () => {
    pozos = [pozo("1", { groupId: "g1" }), pozo("2"), pozo("3")]
    const { user } = renderPage()
    await user.type(search(), "caro")
    await user.click(screen.getByRole("button", { name: "Grupo" }))
    await user.click(await screen.findByRole("menuitemradio", { name: "Martes noche" }))
    await waitFor(() => expect(rows()).toHaveLength(1))
    await user.keyboard("{Escape}")

    await user.click(await screen.findByRole("button", { name: "Borrar filtros" }))
    await waitFor(() => expect(rows()).toHaveLength(3))
    expect(search()).toHaveValue("caro")
  })

  it("keeps the search when coming back from a pozo", async () => {
    pozos = [pozo("1"), pozo("2")]
    const { router, user } = renderPage()
    await user.type(search(), "pozo 2")
    await waitFor(() => expect(rows()).toHaveLength(1))
    await user.click(rows()[0])
    expect(screen.getByText("el pozo")).toBeVisible()

    await act(() => router.navigate(-1))
    expect(search()).toHaveValue("pozo 2")
    expect(rows()).toHaveLength(1)
  })

  it("starts from what was searched on another page", () => {
    pozos = [pozo("1"), pozo("2")]
    renderPage("?q=pozo+2")
    expect(search()).toHaveValue("pozo 2")
    expect(rows()).toHaveLength(1)
  })

  it("drops that search from the address once it is edited, and keeps it on going back", async () => {
    pozos = [pozo("1"), pozo("2")]
    const { user, router } = renderPage("?q=pozo+2")
    expect(router.state.location.search).toBe("?q=pozo+2")
    await user.clear(search())
    expect(router.state.location.search).toBe("")
    await user.type(search(), "pozo 1")
    await waitFor(() => expect(rows()).toHaveLength(1))

    await user.click(rows()[0])
    await screen.findByText("el pozo")
    await act(() => router.navigate(-1))
    expect(search()).toHaveValue("pozo 1")
  })

  it("draws a long history a page at a time, and starts over with another search", async () => {
    pozos = Array.from({ length: 100 }, (_, i) =>
      pozo(String(i), { finishedAt: Date.now() - i * DAY }),
    )
    const { user } = renderPage()
    expect(rows()).toHaveLength(40)
    act(() => reachEnd?.())
    expect(rows()).toHaveLength(80)
    act(() => reachEnd?.())
    expect(rows()).toHaveLength(100)
    expect(reachEnd).toBeNull()

    await user.type(search(), "pozo")
    await waitFor(() => expect(rows()).toHaveLength(40))
  })

  it("only organizers can filter by how many played", () => {
    pozos = [pozo("1")]
    renderPage()
    expect(screen.queryByRole("button", { name: "Jugadores" })).toBeNull()
  })

  it("with nothing played there is nothing to search, only a way to Pozos", () => {
    renderPage()
    expect(screen.getByText("Todavía no jugaste ningún pozo")).toBeVisible()
    expect(screen.getByRole("link", { name: "Ir a Pozos" })).toHaveAttribute("href", "/pozos")
    expect(screen.queryByRole("searchbox")).toBeNull()
  })

  it("doesn't say that there is nothing when it couldn't be read", () => {
    known = false
    renderPage()
    expect(screen.getByText("No pudimos cargar el historial")).toBeVisible()
    expect(screen.queryByText(/Todavía no/)).toBeNull()
  })

  it("while loading it doesn't say that there is nothing", () => {
    hydrated = false
    renderPage()
    expect(screen.getByLabelText("Cargando")).toBeInTheDocument()
    expect(screen.queryByText(/Todavía no/)).toBeNull()
  })

  it("waits for the groups' names before saying that nothing matches", async () => {
    groupsHydrated = false
    pozos = [pozo("1", { groupId: "g1" })]
    const { user } = renderPage()
    expect(rows()).toHaveLength(1)

    await user.type(search(), "marte")
    expect(await screen.findByLabelText("Cargando")).toBeInTheDocument()
    expect(screen.queryByText("Ningún pozo coincide")).toBeNull()

    groupsHydrated = true
    await user.type(search(), "s")
    await waitFor(() => expect(rows()).toHaveLength(1))
  })
})
