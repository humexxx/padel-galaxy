// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Link, MemoryRouter, Route, Routes, useNavigate } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { normalizeName, type PlayerRecord } from "@/lib/players"

const { roster } = vi.hoisted(() => ({
  roster: { players: [] as unknown[], hydrated: true, unavailable: false },
}))

vi.mock("@/hooks/use-players", () => ({ usePlayers: () => roster }))

import { JugadoresPage } from "./jugadores"

function player(name: string, extra: Partial<PlayerRecord> = {}): PlayerRecord {
  return {
    id: normalizeName(name).replace(/\W+/g, "-"),
    ownerId: "owner-1",
    name,
    nameLower: normalizeName(name),
    linkedUid: null,
    invitedEmail: null,
    invitedAt: null,
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  }
}

function PlayerStub() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Atrás</button>
}

function renderPage(query = "") {
  // The search is remembered per visit, and a visit is known by its key.
  const visit = { pathname: "/jugadores", search: query, key: crypto.randomUUID() }
  return render(
    <MemoryRouter initialEntries={[visit]}>
      <Routes>
        <Route
          path="/jugadores"
          element={
            <>
              <JugadoresPage />
              <Link to="/pozos">Pozos</Link>
            </>
          }
        />
        <Route path="/jugadores/:id" element={<PlayerStub />} />
        <Route path="/pozos" element={<Link to="/jugadores">Jugadores</Link>} />
      </Routes>
    </MemoryRouter>,
  )
}

const rows = () => screen.queryAllByRole("listitem").map((li) => within(li).getByRole("link"))
const headings = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent)
const chip = (name: string) => screen.getByRole("button", { name })
const search = () => screen.getByRole("searchbox", { name: "Buscar jugadores" })

beforeEach(() => {
  roster.hydrated = true
  roster.unavailable = false
  roster.players = [
    player("Óscar Paz", { linkedUid: "u1" }),
    player("Ana López", {
      invitedAt: new Date(new Date().getFullYear(), 8, 19).getTime(),
      invitedEmail: "ana@example.com",
    }),
    player("Omar Ruiz"),
    player("Álvaro Ruiz"),
  ]
})

describe("/jugadores", () => {
  it("is an address book: by letter, each row with the state of its account", () => {
    renderPage()
    expect(headings()).toEqual(["A", "O"])
    expect(rows().map((a) => a.getAttribute("href"))).toEqual([
      "/jugadores/alvaro-ruiz",
      "/jugadores/ana-lopez",
      "/jugadores/omar-ruiz",
      "/jugadores/oscar-paz",
    ])
    expect(rows()[0]).not.toHaveTextContent(/cuenta|Invit/)
    expect(rows()[1]).toHaveTextContent("Invitación enviada el 19 sept")
    expect(rows()[1]).toHaveTextContent("ana@example.com")
    expect(rows()[3]).toHaveTextContent("Con cuenta")
  })

  it("filters by account, one state at a time, and none is everybody", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(chip("Sin invitar 2"))
    expect(chip("Sin invitar 2")).toHaveAttribute("aria-pressed", "true")
    expect(rows()).toHaveLength(2)

    await user.click(chip("Con cuenta 1"))
    expect(chip("Sin invitar 2")).toHaveAttribute("aria-pressed", "false")
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toHaveTextContent("Óscar Paz")
    expect(headings()).toEqual(["1 jugador"])
    expect(rows()[0]).not.toHaveTextContent("Con cuenta")

    await user.click(chip("Con cuenta 1"))
    expect(rows()).toHaveLength(4)
  })

  it("searches in a flat list, along with the filter, and the counts follow", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(search(), "ruiz")
    expect(headings()).toEqual(["2 jugadores"])
    expect(chip("Con cuenta 0")).toBeInTheDocument()

    await user.clear(search())
    await user.type(search(), "oscar")
    expect(headings()).toEqual(["1 jugador"])

    await user.click(chip("Invitados 0"))
    expect(rows()).toHaveLength(0)
    expect(screen.getByText("Ningún jugador coincide")).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Borrar filtros" }))
    expect(search()).toHaveValue("")
    expect(rows()).toHaveLength(4)
  })

  it("remembers the search and the filter while looking at a player, and only then", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(search(), "ruiz")
    await user.click(chip("Sin invitar 2"))
    await user.click(rows()[0])
    await user.click(await screen.findByRole("button", { name: "Atrás" }))
    expect(search()).toHaveValue("ruiz")
    expect(chip("Sin invitar 2")).toHaveAttribute("aria-pressed", "true")

    await user.click(screen.getByRole("link", { name: "Pozos" }))
    await user.click(screen.getByRole("link", { name: "Jugadores" }))
    expect(search()).toHaveValue("")
    expect(rows()).toHaveLength(4)
  })

  it("starts from what was searched on another page, and lets go of it", async () => {
    const user = userEvent.setup()
    renderPage("?q=ruiz")
    expect(search()).toHaveValue("ruiz")
    expect(rows()).toHaveLength(2)

    await user.clear(search())
    expect(rows()).toHaveLength(4)
    await user.click(rows()[0])
    await user.click(await screen.findByRole("button", { name: "Atrás" }))
    expect(search()).toHaveValue("")
  })

  it("an empty roster says where players come from", () => {
    roster.players = []
    renderPage()
    expect(screen.getByText("Todavía no tenés jugadores")).toBeVisible()
    expect(screen.getByRole("link", { name: "Crear un pozo" })).toHaveAttribute(
      "href",
      "/pozos/nuevo",
    )
    expect(screen.queryByRole("searchbox")).toBeNull()
  })

  it("doesn't call it empty when it couldn't be read", () => {
    Object.assign(roster, { players: [], unavailable: true })
    renderPage()
    expect(screen.getByText("No pudimos cargar tus jugadores")).toBeVisible()
    expect(screen.queryByText("Todavía no tenés jugadores")).toBeNull()
  })

  it("doesn't call it empty while it loads", () => {
    roster.players = []
    roster.hydrated = false
    renderPage()
    expect(screen.getByLabelText("Cargando")).toBeInTheDocument()
    expect(screen.queryByText("Todavía no tenés jugadores")).toBeNull()
    expect(screen.queryByText("Ningún jugador coincide")).toBeNull()
  })
})
