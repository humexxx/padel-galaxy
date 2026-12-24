// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import * as React from "react"
import { createMemoryRouter, Outlet, RouterProvider } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useScrollMemory } from "@/components/shell/use-scroll-memory"
import type { GroupRecord } from "@/lib/groups"
import { DEFAULT_CONFIG, createPozo } from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"

const { data } = vi.hoisted(() => ({
  data: {
    group: null as unknown,
    pozos: [] as unknown[],
    groupHydrated: true,
    pozosHydrated: true,
  },
}))

vi.mock("@/hooks/use-groups", () => ({
  useGroup: () => ({ group: data.group, hydrated: data.groupHydrated }),
}))
vi.mock("@/hooks/use-group-pozos", () => ({
  useGroupPozos: () => ({ pozos: data.pozos, hydrated: data.pozosHydrated }),
}))
vi.mock("@/lib/firebase", () => ({ db: {}, auth: {} }))

import { GrupoDetallePage } from "./grupo-detalle"

const NAMES: Record<string, string> = {
  ana: "Ana García",
  leo: "Leo Paz",
  sol: "Sol Ríos",
  teo: "Teo Luna",
}
type Result = [pairA: [string, string], games: [number, number], pairB: [string, string]]

const NOW = new Date(2026, 11, 16, 23).getTime()
const YEARS_AGO = new Date(2024, 9, 9, 23).getTime()

function finished(id: string, at: number, results: Result[]): Pozo {
  const ids = new Set(results.flatMap(([a, , b]) => [...a, ...b]))
  return {
    ...createPozo({
      name: `Pozo ${id}`,
      ownerId: "o",
      players: [...ids].map((key) => ({ id: key, name: NAMES[key] ?? `Jugador ${key}` })),
      config: DEFAULT_CONFIG,
    }),
    id,
    status: "finished",
    finishedAt: at,
    matches: results.map(([a, [gamesA, gamesB], b], round) => ({
      id: `${id}-${round}`,
      round,
      court: 1,
      teamA: { playerA: a[0], playerB: a[1] },
      teamB: { playerA: b[0], playerB: b[1] },
      gamesA,
      gamesB,
    })) as unknown as Pozo["matches"],
  }
}

const FIRST: Result[] = [
  [["ana", "leo"], [6, 2], ["sol", "teo"]],
  [["ana", "sol"], [6, 1], ["leo", "teo"]],
]
const SECOND: Result[] = [
  [["sol", "teo"], [3, 2], ["ana", "leo"]],
  [["leo", "teo"], [3, 2], ["ana", "sol"]],
  [["ana", "teo"], [3, 1], ["leo", "sol"]],
]

/** The part of the app's frame that scrolls. */
function Frame() {
  const ref = React.useRef<HTMLElement>(null)
  useScrollMemory(ref)
  return (
    <main ref={ref} id="contenido">
      <Outlet />
    </main>
  )
}

function renderPage(url = "/pozos/grupos/g1") {
  const router = createMemoryRouter(
    [
      {
        element: <Frame />,
        children: [
          { path: "/pozos/grupos/:id", element: <GrupoDetallePage /> },
          { path: "*", element: <p>Otra página</p> },
        ],
      },
    ],
    { initialEntries: [url] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const table = () => screen.getByRole("table")
/** Each player's name and the figure the table is ordered by. */
const ranking = () =>
  within(table())
    .getAllByRole("row")
    .slice(1)
    .map((row) => {
      const cells = within(row).getAllByRole("cell")
      return [within(cells[1]).getByRole("link").textContent, cells.at(-1)!.textContent]
    })

beforeEach(() => {
  const group: Partial<GroupRecord> = { id: "g1", name: "Martes noche" }
  Object.assign(data, {
    group,
    pozos: [finished("dos", NOW, SECOND), finished("uno", NOW - 3_600_000, FIRST)],
    groupHydrated: true,
    pozosHydrated: true,
  })
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
})
afterEach(() => {
  vi.useRealTimers()
})

describe("the group's page", () => {
  it("adds up everyone's games", () => {
    renderPage()
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Martes noche")
    expect(screen.getByText("2 pozos · 4 jugadores por pozo")).toBeVisible()
    expect(screen.getByRole("link", { name: "Volver" })).toHaveAttribute(
      "href",
      "/pozos?ver=grupos",
    )
    expect(ranking()).toEqual([
      ["AAna García", "19"],
      ["SSol Ríos", "14"],
      ["LLeo Paz", "13"],
      ["TTeo Luna", "12"],
    ])
  })

  it("orders the table by something else, and keeps it in the URL", async () => {
    const router = renderPage()
    fireEvent.click(screen.getByRole("tab", { name: "Partidos" }))
    await waitFor(() => expect(router.state.location.search).toBe("?orden=partidos"))
    expect(router.state.historyAction).toBe("REPLACE")
    expect(ranking()).toEqual([
      ["AAna García", "3"],
      ["TTeo Luna", "3"],
      ["SSol Ríos", "2"],
      ["LLeo Paz", "2"],
    ])
  })

  it("opens the player from anywhere in the row, with the way back to this table", async () => {
    const router = renderPage("/pozos/grupos/g1?orden=puntos")
    fireEvent.click(within(table()).getAllByRole("cell").at(-1)!)
    await waitFor(() => expect(router.state.location.pathname).toBe("/jugadores/leo"))
    expect(router.state.location.state).toEqual({ from: "/pozos/grupos/g1?orden=puntos" })

    await act(() => router.navigate(-1))
    fireEvent.click(within(table()).getByRole("link", { name: /Teo Luna/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe("/jugadores/teo"))
    expect(router.state.location.state).toEqual({ from: "/pozos/grupos/g1?orden=puntos" })
  })

  it("is still where one left it after filtering, opening a player and coming back", async () => {
    const router = renderPage()
    const main = screen.getByRole("main")
    main.scrollTop = 300
    fireEvent.scroll(main)
    fireEvent.click(screen.getByRole("button", { name: "Mejor por semana" }))
    await waitFor(() => expect(router.state.location.search).toBe("?semanal=1"))

    fireEvent.click(within(table()).getByRole("link", { name: /Teo Luna/ }))
    expect(await screen.findByText("Otra página")).toBeVisible()
    expect(main.scrollTop).toBe(0)

    await act(() => router.navigate(-1))
    expect(router.state.location.search).toBe("?semanal=1")
    expect(main.scrollTop).toBe(300)
  })

  it("counts another period", async () => {
    const user = userEvent.setup()
    data.pozos = [...data.pozos, finished("viejo", YEARS_AGO, FIRST)]
    const router = renderPage()
    expect(screen.getByText(/^2 pozos terminados\./)).toBeVisible()

    await user.click(screen.getByRole("button", { name: /Período/ }))
    await user.click(await screen.findByRole("menuitemradio", { name: "Todos los pozos" }))
    expect(router.state.location.search).toBe("?periodo=todos")
    expect(screen.getByText(/^3 pozos terminados\./)).toBeVisible()
    expect(ranking()[0]).toEqual(["AAna García", "31"])
  })

  it("counts only each one's best pozo of the week", async () => {
    renderPage()
    fireEvent.click(screen.getByRole("button", { name: "Mejor por semana" }))
    // Ana's best was 12 games in the first one, Teo's 9 in the second.
    await waitFor(() =>
      expect(ranking()).toEqual([
        ["AAna García", "12"],
        ["TTeo Luna", "9"],
        ["SSol Ríos", "8"],
        ["LLeo Paz", "7"],
      ]),
    )
    expect(screen.getByText(/cuenta solo el mejor/)).toBeVisible()
  })

  it("has a way out of a period without pozos", async () => {
    data.pozos = [finished("viejo", YEARS_AGO, FIRST)]
    renderPage("/pozos/grupos/g1?periodo=mes")
    expect(screen.getByText("Ningún pozo terminado este mes")).toBeVisible()
    fireEvent.click(screen.getByRole("button", { name: "Ver todos los pozos" }))
    await waitFor(() => expect(ranking()).toHaveLength(4))
  })

  it("folds a long table, since the chart comes under it", async () => {
    const more: Result[] = [
      [["a", "b"], [6, 3], ["c", "d"]],
      [["e", "f"], [6, 3], ["g", "h"]],
    ]
    data.pozos = [finished("grande", NOW, [...FIRST, ...more])]
    const router = renderPage()
    expect(ranking()).toHaveLength(8)

    fireEvent.click(screen.getByRole("button", { name: "Ver los 12 jugadores" }))
    await waitFor(() => expect(ranking()).toHaveLength(12))
    expect(router.state.location.search).toBe("?completa=1")
    fireEvent.click(screen.getByRole("button", { name: "Ver menos" }))
    await waitFor(() => expect(ranking()).toHaveLength(8))
  })

  it("says when the table will show up", () => {
    data.pozos = [{ ...(data.pozos[0] as Pozo), status: "playing" }]
    renderPage()
    expect(screen.getByText("Todavía no hay tabla")).toBeVisible()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
  })

  it("doesn't repeat itself about a group with one pozo", () => {
    data.pozos = data.pozos.slice(0, 1)
    renderPage()
    expect(screen.getByText("1 pozo · 4 jugadores")).toBeVisible()
  })

  it("only says it can't find the group once it has looked", () => {
    Object.assign(data, { group: null, groupHydrated: false })
    renderPage()
    expect(screen.getByLabelText("Cargando")).toBeInTheDocument()
    expect(screen.queryByText("No encontramos este grupo")).not.toBeInTheDocument()
  })

  it("leads back to the groups when it doesn't exist", () => {
    Object.assign(data, { group: null, pozos: [] })
    renderPage()
    expect(screen.getByText("No encontramos este grupo")).toBeVisible()
    expect(screen.getByRole("link", { name: "Ir a los grupos" })).toHaveAttribute(
      "href",
      "/pozos?ver=grupos",
    )
  })
})
