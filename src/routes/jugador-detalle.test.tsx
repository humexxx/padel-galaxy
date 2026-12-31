// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { PlayerPozoStat } from "@/lib/player-stats"
import type { PlayerRecord } from "@/lib/players"

const { auth, store, usePlayerHistory } = vi.hoisted(() => {
  const store = {
    player: null as unknown,
    hydrated: true,
    history: [] as unknown[],
    historyHydrated: true,
    groups: [] as unknown[],
  }
  return {
    auth: { isAdmin: true, user: { uid: "organizer" } },
    store,
    usePlayerHistory: vi.fn((_id: string, _sort: string) => ({
      history: store.history,
      hydrated: store.historyHydrated,
    })),
  }
})

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => auth }))
vi.mock("@/hooks/use-groups", () => ({
  useGroups: () => ({ groups: store.groups, hydrated: true }),
}))
vi.mock("@/hooks/use-players", () => ({
  usePlayer: () => ({ player: store.player, hydrated: store.hydrated }),
  usePlayers: () => ({ players: [], hydrated: true }),
}))
vi.mock("@/hooks/use-player-history", () => ({ usePlayerHistory }))
vi.mock("@/lib/invites", () => ({ sendPlayerInvite: vi.fn() }))

import { JugadorDetallePage } from "./jugador-detalle"

const LUCIA: PlayerRecord = {
  id: "lucia",
  ownerId: "organizer",
  name: "Lucía Gómez",
  nameLower: "lucia gomez",
  linkedUid: null,
  invitedEmail: null,
  invitedAt: null,
  createdAt: 0,
  updatedAt: 0,
}

const DAY = 24 * 60 * 60 * 1000

function stat(id: string, daysAgo: number, extra: Partial<PlayerPozoStat> = {}): PlayerPozoStat {
  return {
    pozoId: id,
    pozoName: `Pozo ${id}`,
    groupId: null,
    date: Date.now() - daysAgo * DAY,
    playerCount: 8,
    byPairs: false,
    gamesWon: 21,
    matchesWon: 3,
    matchesLost: 4,
    points: 9,
    finalPosition: 2,
    ...extra,
  }
}

const HISTORY = [
  stat("a", 60, { groupId: "g1", finalPosition: 1, gamesWon: 30 }),
  stat("b", 40, { groupId: "g2", finalPosition: 5 }),
  stat("c", 20, { groupId: "g1", finalPosition: 3, byPairs: true, playerCount: 4 }),
]
const GROUPS = [
  { id: "g1", ownerId: "organizer", name: "Martes", nameLower: "martes", createdAt: 0, updatedAt: 0 },
  { id: "g2", ownerId: "organizer", name: "Sábados", nameLower: "sabados", createdAt: 0, updatedAt: 0 },
  { id: "g3", ownerId: "organizer", name: "Ajeno", nameLower: "ajeno", createdAt: 0, updatedAt: 0 },
]

function PozoStub() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Atrás</button>
}

function Elsewhere() {
  const { pathname, search } = useLocation()
  return <p>{pathname + search}</p>
}

function renderPage(state?: { from: string }) {
  // Filters are remembered per visit, and a visit is known by its key.
  const visit = { pathname: "/jugadores/lucia", state, key: crypto.randomUUID() }
  return render(
    <MemoryRouter initialEntries={[visit]}>
      <Routes>
        <Route path="/jugadores/:id" element={<JugadorDetallePage />} />
        <Route path="/pozos/:id" element={<PozoStub />} />
        <Route path="*" element={<Elsewhere />} />
      </Routes>
    </MemoryRouter>,
  )
}

/** Scrolls the name out of view, or back in. */
let showName: (visible: boolean) => void = () => {}

class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    showName = (isIntersecting) =>
      act(() =>
        callback(
          [{ isIntersecting } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        ),
      )
  }
  observe() {}
  disconnect() {}
}

const summary = () => screen.getByRole("region", { name: "Resumen" })
const figure = (label: string) => within(summary()).getByText(label).parentElement!
const pozos = (title = "Pozos jugados") =>
  within(screen.getByRole("region", { name: title })).getAllByRole("link")
const tab = (name: string) => screen.getByRole("tab", { name })
const back = () => screen.queryByRole("link", { name: "Volver" })?.getAttribute("href")

async function pickPeriod(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("button", { name: /Período|Últimos/ }))
  await user.click(await screen.findByRole("menuitemradio", { name }))
  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
}

function onPhone() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query === "(max-width: 37.49rem)",
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver)
  auth.isAdmin = true
  auth.user = { uid: "organizer" }
  store.player = LUCIA
  store.hydrated = true
  store.history = HISTORY
  store.historyHydrated = true
  store.groups = GROUPS
})

describe("/jugadores/:id, who is it", () => {
  it("an organizer can invite someone without an account, and merge a duplicate", async () => {
    const user = userEvent.setup()
    renderPage()
    expect(screen.getByRole("heading", { level: 1, name: "Lucía Gómez" })).toBeVisible()
    expect(screen.getByText("Todavía no tiene cuenta")).toBeVisible()
    expect(back()).toBe("/jugadores")

    await user.click(screen.getByRole("button", { name: "Invitar" }))
    expect(await screen.findByRole("dialog", { name: "Invitar a Lucía Gómez" })).toBeVisible()
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

    await user.click(screen.getByRole("button", { name: "Más opciones" }))
    await user.click(await screen.findByRole("menuitem", { name: "Unir con otro jugador" }))
    expect(await screen.findByRole("dialog", { name: "¿Cuál es el duplicado?" })).toBeVisible()
  })

  it("someone already invited can be sent it again", () => {
    const invitedAt = new Date(new Date().getFullYear(), 8, 19).getTime()
    store.player = { ...LUCIA, invitedEmail: "lucia@example.com", invitedAt }
    renderPage()
    expect(screen.getByText("Invitación enviada a lucia@example.com el 19 sept")).toBeVisible()
    expect(screen.getByRole("button", { name: "Reenviar invitación" })).toBeVisible()
  })

  it("there's nobody to invite once they have an account", () => {
    store.player = { ...LUCIA, linkedUid: "u-lucia", invitedEmail: "lucia@example.com" }
    renderPage()
    expect(screen.getByText("Con cuenta")).toBeVisible()
    expect(screen.queryByRole("button", { name: /Invitar|Reenviar/ })).toBeNull()
    expect(screen.getByRole("button", { name: "Más opciones" })).toBeVisible()
  })

  it("a player sees their own page, without the organizer's tools or an arrow", () => {
    auth.isAdmin = false
    auth.user = { uid: "u-lucia" }
    store.player = { ...LUCIA, linkedUid: "u-lucia" }
    renderPage()
    expect(screen.getByText("Vinculado a tu cuenta")).toBeVisible()
    expect(screen.queryByRole("button", { name: /Invitar|Más opciones/ })).toBeNull()
    expect(back()).toBeUndefined()
    expect(pozos()).toHaveLength(3)
  })

  it("and somebody else's, where they only get the pozos they share", () => {
    auth.isAdmin = false
    auth.user = { uid: "u-martin" }
    renderPage()
    expect(screen.queryByRole("button", { name: /Invitar|Más opciones/ })).toBeNull()
    expect(back()).toBe("/pozos")
    expect(pozos("Pozos que jugaron juntos")).toHaveLength(3)
  })

  it("on a phone the bar shows the name only while it is out of view", () => {
    onPhone()
    renderPage()
    const title = () => screen.getByRole("heading", { level: 1, name: "Lucía Gómez" })
    expect(title()).toHaveClass("opacity-0")
    showName(false)
    expect(title()).not.toHaveClass("opacity-0")
    showName(true)
    expect(title()).toHaveClass("opacity-0")
  })

  it.each([
    [true, "Buscar jugadores", "/jugadores?q=ana+l%C3%B3pez"],
    [false, "Buscar pozos", "/historial?q=ana+l%C3%B3pez"],
  ])("the search takes what was typed to its list (admin: %s)", async (isAdmin, label, url) => {
    const user = userEvent.setup()
    auth.isAdmin = isAdmin
    renderPage()
    const search = screen.getByRole("searchbox", { name: label })
    await user.type(search, "  {Enter}")
    expect(search).toBeVisible()
    await user.type(search, "ana lópez{Enter}")
    expect(screen.getByText(url)).toBeVisible()
  })

  it("the arrow leads to wherever they came from", () => {
    renderPage({ from: "/pozos/grupos/g1" })
    expect(back()).toBe("/pozos/grupos/g1")
  })

  it.each([
    [true, "Ver jugadores", "/jugadores"],
    [false, "Ir a Pozos", "/pozos"],
  ])("a player that isn't there has a way out (admin: %s)", (isAdmin, label, href) => {
    auth.isAdmin = isAdmin
    store.player = null
    renderPage()
    expect(screen.getByText("No encontramos a este jugador")).toBeVisible()
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href)
  })

  it("doesn't say they're missing, or that they haven't played, while it loads", () => {
    store.player = null
    store.hydrated = false
    const { unmount } = renderPage()
    expect(screen.queryByText("No encontramos a este jugador")).toBeNull()
    unmount()

    store.player = LUCIA
    store.hydrated = true
    store.history = []
    store.historyHydrated = false
    renderPage()
    expect(screen.getByRole("heading", { name: "Lucía Gómez" })).toBeVisible()
    expect(screen.getByLabelText("Cargando")).toBeInTheDocument()
    expect(screen.queryByText("Todavía no jugó ningún pozo")).toBeNull()
  })
})

describe("/jugadores/:id, their results", () => {
  it("shows the totals and the pozos, the latest first", () => {
    renderPage()
    expect(figure("Pozos")).toHaveTextContent("3")
    expect(figure("Ganados")).toHaveTextContent("1")
    expect(figure("Podios")).toHaveTextContent("2")
    expect(figure("Promedio")).toHaveTextContent("3°")
    expect(pozos().map((a) => a.getAttribute("href"))).toEqual(["/pozos/c", "/pozos/b", "/pozos/a"])
    expect(pozos()[0]).toHaveTextContent(/Posición 3° de 4.*Pozo c.*Por parejas.*Martes.*21 games/)
    expect(pozos()[2]).toHaveTextContent(/Posición 1° de 8.*30 games/)
  })

  it("each figure brings its own ranking, and the positions keep the last one", async () => {
    const user = userEvent.setup()
    renderPage()
    expect(usePlayerHistory).toHaveBeenLastCalledWith("lucia", "games")
    expect(summary()).toHaveTextContent("Posiciones por games ganados")

    await user.click(tab("Partidos"))
    expect(usePlayerHistory).toHaveBeenLastCalledWith("lucia", "matchesWon")
    expect(pozos()[0]).toHaveTextContent("3 ganados4 perdidos")

    await user.click(tab("Puntos"))
    expect(usePlayerHistory).toHaveBeenLastCalledWith("lucia", "points")
    expect(pozos()[0]).toHaveTextContent("9 puntos")

    await user.click(tab("Posición"))
    expect(usePlayerHistory).toHaveBeenLastCalledWith("lucia", "points")
    expect(summary()).toHaveTextContent("Posiciones por puntos")
    expect(screen.getByRole("slider", { name: "Posición por pozo" })).toHaveAttribute(
      "aria-valuetext",
      expect.stringMatching(/^Pozo c, .+, 3° de 4 parejas$/),
    )
  })

  it("filters by period and by groups they have played in, and always has a way out", async () => {
    const user = userEvent.setup()
    renderPage()
    await pickPeriod(user, "Últimos 30 días")
    expect(pozos()).toHaveLength(1)
    expect(figure("Pozos")).toHaveTextContent("1")

    await user.click(screen.getByRole("button", { name: "Grupo" }))
    expect(await screen.findAllByRole("checkbox")).toHaveLength(2)
    expect(screen.queryByRole("checkbox", { name: "Ajeno" })).toBeNull()
    await user.click(screen.getByRole("checkbox", { name: "Sábados" }))
    await user.click(screen.getByRole("button", { name: "Listo" }))

    expect(screen.getByText("Ningún pozo coincide")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Borrar filtros" }))
    expect(pozos()).toHaveLength(3)
    expect(screen.getByRole("button", { name: "Período" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Grupo" })).toBeVisible()
  })

  it("doesn't offer groups when there's a single one that says nothing", () => {
    store.history = HISTORY.map((h) => ({ ...h, groupId: "g1" }))
    renderPage()
    expect(screen.queryByRole("button", { name: "Grupo" })).toBeNull()
  })

  it("opens a pozo, and everything is as it was on the way back", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(tab("Puntos"))
    await user.click(tab("Posición"))
    await pickPeriod(user, "Últimos 30 días")
    await user.click(pozos()[0])
    expect(screen.queryByRole("tab")).toBeNull()

    await user.click(await screen.findByRole("button", { name: "Atrás" }))
    expect(tab("Posición")).toHaveAttribute("aria-selected", "true")
    expect(summary()).toHaveTextContent("Posiciones por puntos")
    expect(pozos()).toHaveLength(1)
  })

  it("a single pozo has no line to draw nor anything to filter", () => {
    store.history = [HISTORY[0]]
    renderPage()
    expect(screen.queryByRole("slider")).toBeNull()
    expect(screen.getByText("Desde el segundo pozo, acá se ve la evolución.")).toBeVisible()
    expect(screen.queryByRole("button", { name: "Período" })).toBeNull()
    expect(pozos()).toHaveLength(1)
  })

  it.each([
    ["yourself", false, "u-lucia", "Todavía no jugaste ningún pozo"],
    ["an organizer", true, "organizer", "Todavía no jugó ningún pozo"],
    ["another player", false, "u-martin", "Todavía no jugaron juntos"],
  ])("no pozos yet, for %s", (_who, isAdmin, uid, title) => {
    auth.isAdmin = isAdmin
    auth.user = { uid }
    store.player = { ...LUCIA, linkedUid: "u-lucia" }
    store.history = []
    renderPage()
    expect(screen.getByText(title)).toBeVisible()
    expect(screen.queryByRole("tab")).toBeNull()
  })
})
