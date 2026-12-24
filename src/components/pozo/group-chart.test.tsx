// @vitest-environment jsdom
import * as React from "react"
import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock("sonner", () => ({ toast }))

import { GroupChart } from "./group-chart"
import type { ChartStop, Slots } from "./group-chart-data"

/** In the table's order: the first one has the most. */
const PLAYERS = [
  "Ana García",
  "Leo Paz",
  "Sol Ríos",
  "Teo Luna",
  "Uma Díaz",
  "Iván Sosa",
  "Eva Cruz",
  "Noa Vera",
  "Paz Roca",
  "Gil Mora",
  "Ema Toro",
  "Zoe Lima",
].map((name, i) => ({ id: `p${i}`, name }))

/** Everyone won one game less than the one before them in the table. */
function stop(day: number, players = PLAYERS): ChartStop {
  return {
    key: `pozo-${day}`,
    date: new Date(2026, 11, day, 22).getTime(),
    title: `Pozo del ${day}`,
    values: new Map(players.map((p) => [p.id, day + 20 - PLAYERS.indexOf(p)])),
  }
}

const STOPS = [stop(2), stop(9, PLAYERS.slice(1)), stop(16)]

function Harness({
  players = PLAYERS.slice(0, 5),
  stops = STOPS,
  initial = null,
}: {
  players?: typeof PLAYERS
  stops?: ChartStop[]
  initial?: Slots | null
}) {
  const [slots, setSlots] = React.useState<Slots | null>(initial)
  return (
    <GroupChart
      subtitle="Games ganados en cada pozo"
      stops={stops}
      weekly={false}
      players={players}
      slots={slots}
      onSlotsChange={setSlots}
    />
  )
}

function renderChart(props: React.ComponentProps<typeof Harness> = {}) {
  return render(<Harness {...props} />, { wrapper: MemoryRouter })
}

const plot = () => screen.getByRole("slider", { name: "Games ganados en cada pozo" })
const chips = () => screen.getByRole("group", { name: "Jugadores en el gráfico" })
const chip = (name: string) => within(chips()).getByRole("button", { name })
const chosen = () =>
  within(chips())
    .getAllByRole("button", { pressed: true })
    .map((b) => b.getAttribute("aria-label"))
/** What the numbers over the plot say. */
const reading = () => screen.queryAllByRole("listitem").map((li) => li.textContent)

beforeEach(() => {
  toast.mockClear()
  // Dates of the current year are written without it.
  vi.useFakeTimers({ now: new Date(2026, 11, 23), toFake: ["Date"] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("<GroupChart />", () => {
  it("starts with the first three of the table, at the last pozo", () => {
    renderChart()
    expect(chosen()).toEqual(["Ana García", "Leo Paz", "Sol Ríos"])
    expect(reading()).toEqual(["Ana36", "Leo35", "Sol34"])
    expect(screen.getByRole("link", { name: "Pozo del 16" })).toHaveAttribute(
      "href",
      "/pozos/pozo-16",
    )
  })

  it("goes along the pozos with the keyboard", async () => {
    const user = userEvent.setup()
    renderChart()
    plot().focus()
    await user.keyboard("{ArrowLeft}")
    expect(reading()).toEqual(["Ana–no jugó", "Leo28", "Sol27"])
    expect(plot()).toHaveAttribute(
      "aria-valuetext",
      "Pozo del 9, 9 de diciembre, Ana no jugó, Leo 28, Sol 27",
    )
    await user.keyboard("{Home}{ArrowLeft}")
    expect(plot()).toHaveAttribute("aria-valuenow", "1")
    await user.keyboard("{End}{ArrowRight}")
    expect(plot()).toHaveAttribute("aria-valuenow", "3")
  })

  it("goes to the pozo under the finger, and stays there", () => {
    renderChart()
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 320, 264),
    )
    fireEvent.click(plot(), { clientX: 30 })
    expect(plot()).toHaveAttribute("aria-valuenow", "1")
    fireEvent.pointerLeave(plot())
    expect(plot()).toHaveAttribute("aria-valuenow", "1")
  })

  it("only takes a sideways drag: a vertical one is the page scrolling", () => {
    renderChart()
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 320, 264),
    )
    const touch = { pointerType: "touch" }
    fireEvent.pointerDown(plot(), { ...touch, clientX: 30, clientY: 100 })
    fireEvent.pointerMove(plot(), { ...touch, clientX: 34, clientY: 120 })
    expect(plot()).toHaveAttribute("aria-valuenow", "3")
    fireEvent.pointerMove(plot(), { ...touch, clientX: 70, clientY: 104 })
    expect(plot()).toHaveAttribute("aria-valuenow", "1")
  })

  it("puts lines on and takes them off with the chips", () => {
    renderChart()
    fireEvent.click(chip("Teo Luna"))
    expect(reading()).toEqual(["Ana36", "Leo35", "Sol34", "Teo33"])
    for (const name of ["Ana García", "Leo Paz", "Sol Ríos", "Teo Luna"]) {
      fireEvent.click(chip(name))
    }
    expect(reading()).toEqual([])
    expect(screen.getByText("Elegí un jugador para ver su línea")).toBeVisible()
  })

  it("says why a ninth line doesn't fit", () => {
    renderChart({
      players: PLAYERS.slice(0, 10),
      initial: PLAYERS.slice(0, 8).map((p) => p.id),
    })
    fireEvent.click(chip("Gil Mora"))
    expect(toast).toHaveBeenCalledWith("Se comparan hasta 8 jugadores a la vez")
    expect(chosen()).toHaveLength(8)
  })

  it("finds anyone in a big group, and their chip stays at hand", async () => {
    const user = userEvent.setup()
    renderChart({ players: PLAYERS })
    expect(within(chips()).queryByRole("button", { name: "Zoe Lima" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Buscar jugador" }))
    await user.type(await screen.findByRole("combobox"), "zoé")
    await user.click(screen.getByRole("option", { name: /Zoe Lima/ }))
    expect(screen.getByRole("option", { name: /Zoe Lima/ })).toBeChecked()
    await user.keyboard("{Escape}")

    expect(chosen()).toEqual(["Zoe Lima", "Ana García", "Leo Paz", "Sol Ríos"])
    fireEvent.click(chip("Zoe Lima"))
    expect(chip("Zoe Lima")).toHaveAttribute("aria-pressed", "false")
  })

  it("doesn't draw a line through a single pozo", () => {
    renderChart({ stops: [stop(16)] })
    expect(screen.getByText(/Hacen falta al menos dos pozos/)).toBeVisible()
    expect(screen.queryByRole("slider")).not.toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
