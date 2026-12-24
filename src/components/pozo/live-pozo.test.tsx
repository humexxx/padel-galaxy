// @vitest-environment jsdom
import * as React from "react"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  DEFAULT_CONFIG,
  advanceRound,
  beginPlay,
  createPozo,
  recordMatchResult,
  startPozo,
} from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ user: { uid: "owner-1" }, isAdmin: true }),
}))
vi.mock("@/components/pozo/pozo-header", () => ({ PozoHeader: () => null }))

import { LivePozo } from "./live-pozo"

const originalMatchMedia = window.matchMedia

/** A phone: touch, narrow. */
function mockPhone() {
  window.matchMedia = ((query: string) => ({
    matches: query === "(pointer: coarse)" || query === "(max-width: 39.99rem)",
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
}

function newPozo(): Pozo {
  return beginPlay(
    startPozo(
      createPozo({
        name: "Test",
        ownerId: "owner-1",
        players: Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` })),
        config: { ...DEFAULT_CONFIG, courts: 2 },
      }),
    ),
  )
}

/** What another phone does to the pozo. */
let elsewhere: (change: (pozo: Pozo) => Pozo) => void

function saveElsewhere(court: number, gamesA: number, gamesB: number) {
  const { matches, currentRound } = current
  const match = matches.find((m) => m.round === currentRound && m.court === court)!
  act(() => elsewhere((p) => recordMatchResult(p, match.id, gamesA, gamesB)))
}

function finishRoundElsewhere(pozo: Pozo): Pozo {
  return advanceRound(
    pozo.matches.reduce((p, match) => recordMatchResult(p, match.id, 6, 4), pozo),
  )
}

let current: Pozo

function Game({ initial }: { initial: Pozo }) {
  const [pozo, setPozo] = React.useState(initial)
  React.useEffect(() => {
    current = pozo
  })
  React.useEffect(() => {
    elsewhere = setPozo
  }, [])
  return (
    <main id="contenido">
      <LivePozo pozo={pozo} canEdit onUpdate={setPozo} />
      <button onClick={() => setPozo(finishRoundElsewhere)}>otro teléfono avanza</button>
    </main>
  )
}

const pad = () => screen.queryByRole("region", { name: /^Games de/ })
const press = (name: string) =>
  fireEvent.click(within(pad()!).getByRole("button", { name }))
const scoreButtons = () => screen.getAllByRole("button", { name: /^Games de .+: / })
const shown = () => scoreButtons().map((b) => b.getAttribute("aria-label")!.split(": ")[1])
const saved = () =>
  current.matches
    .filter((m) => m.round === current.currentRound)
    .sort((a, b) => a.court - b.court)
    .map((m) => [m.gamesA, m.gamesB])

describe("on a wide screen", () => {
  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it("puts the table next to the matches at Tailwind's lg, which follows the text size", () => {
    window.matchMedia = ((query: string) => ({
      matches: query === "(min-width: 64rem)",
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia
    render(<Game initial={newPozo()} />, { wrapper: MemoryRouter })
    expect(screen.queryByRole("tab", { name: "Posiciones" })).toBeNull()
    expect(screen.getByRole("table")).toBeInTheDocument()
  })
})

describe("scoring a round on a phone", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockPhone()
    render(<Game initial={newPozo()} />)
    act(() => vi.advanceTimersByTime(1000))
  })
  afterEach(() => {
    vi.useRealTimers()
    window.matchMedia = originalMatchMedia
  })

  it("goes from one team to the other and on to the next court, one key each", () => {
    fireEvent.click(screen.getByRole("button", { name: "Cargar resultados" }))
    press("6")
    expect(shown()).toEqual(["6", "sin cargar", "sin cargar", "sin cargar"])
    expect(saved()).toEqual([[null, null], [null, null]])
    press("3")
    expect(saved()).toEqual([[6, 3], [null, null]])
    press("4")
    press("6")
    expect(saved()).toEqual([[6, 3], [4, 6]])
    expect(pad()).toBeNull()
    expect(screen.getByRole("button", { name: "Siguiente ronda" })).toBeInTheDocument()
  })

  it("a double tap on the last score doesn't also skip to the next round", () => {
    fireEvent.click(screen.getByRole("button", { name: "Cargar resultados" }))
    for (const n of ["6", "3", "4", "6"]) press(n)
    act(() => vi.advanceTimersByTime(300))
    const next = () => screen.getByRole("button", { name: "Siguiente ronda" })
    expect(next()).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(next())
    act(() => vi.advanceTimersByTime(700))
    fireEvent.click(next())
    expect(current.currentRound).toBe(0)
    act(() => vi.advanceTimersByTime(900))
    expect(next()).not.toHaveAttribute("aria-disabled")
    fireEvent.click(screen.getByRole("button", { name: "Siguiente ronda" }))
    expect(current.currentRound).toBe(1)
  })

  it("starts with the court that was tapped and comes back for the rest", () => {
    fireEvent.click(scoreButtons()[2])
    press("5")
    press("2")
    expect(saved()).toEqual([[null, null], [5, 2]])
    press("6")
    press("1")
    expect(saved()).toEqual([[6, 1], [5, 2]])
    expect(pad()).toBeNull()
  })

  it("corrects a result without moving on to another court", () => {
    fireEvent.click(scoreButtons()[0])
    press("6")
    press("3")
    fireEvent.click(within(pad()!).getByRole("button", { name: "Listo" }))
    fireEvent.click(scoreButtons()[0])
    expect(within(pad()!).getByRole("button", { name: "6" })).toHaveClass("bg-secondary")
    press("7")
    press("5")
    expect(saved()).toEqual([[7, 5], [null, null]])
    expect(pad()).toBeNull()
  })

  it("keeps half a result on screen until the other half comes", () => {
    fireEvent.click(scoreButtons()[0])
    press("6")
    fireEvent.click(within(pad()!).getByRole("button", { name: "Listo" }))
    expect(shown()[0]).toBe("6")
    expect(saved()[0]).toEqual([null, null])
    fireEvent.click(screen.getByRole("button", { name: "Cargar resultados" }))
    press("4")
    expect(saved()[0]).toEqual([6, 4])
  })

  it("enters scores of ten and more, and the next one starts from single digits", () => {
    fireEvent.click(scoreButtons()[0])
    press("Más de 9")
    press("12")
    expect(shown()[0]).toBe("12")
    press("3")
    expect(saved()[0]).toEqual([12, 3])
  })

  it("takes a physical keyboard too", () => {
    fireEvent.click(scoreButtons()[0])
    fireEvent.keyDown(window, { key: "6" })
    fireEvent.keyDown(window, { key: "2" })
    expect(saved()[0]).toEqual([6, 2])
    fireEvent.keyDown(window, { key: "Escape" })
    expect(pad()).toBeNull()
  })

  it("closes when another phone moves the pozo to the next round", () => {
    fireEvent.click(scoreButtons()[0])
    press("6")
    fireEvent.click(screen.getByRole("button", { name: "otro teléfono avanza" }))
    expect(pad()).toBeNull()
    expect(shown()).toEqual(["sin cargar", "sin cargar", "sin cargar", "sin cargar"])
  })

  it("only what is typed here says when a result is complete and where to go next", () => {
    fireEvent.click(screen.getByRole("button", { name: "Cargar resultados" }))
    saveElsewhere(1, 4, 6)
    expect(shown().slice(0, 2)).toEqual(["4", "6"])
    press("4")
    expect(shown().slice(0, 2)).toEqual(["4", "sin cargar"])
    for (const n of ["6", "3", "6"]) press(n)
    expect(saved()).toEqual([[4, 6], [3, 6]])
  })

  it("doesn't mix half a result with the one another phone saves", () => {
    fireEvent.click(scoreButtons()[0])
    press("4")
    saveElsewhere(1, 6, 3)
    expect(shown().slice(0, 2)).toEqual(["4", "sin cargar"])
    fireEvent.click(scoreButtons()[1])
    press("6")
    expect(saved()[0]).toEqual([4, 6])
  })

  it("doesn't mix a correction with the one another phone makes", () => {
    saveElsewhere(1, 6, 4)
    fireEvent.click(scoreButtons()[0])
    press("7")
    saveElsewhere(1, 2, 6)
    press("5")
    expect(saved()[0]).toEqual([7, 5])
  })

  it("shows the stored result over half of one that was left behind", () => {
    fireEvent.click(scoreButtons()[0])
    press("4")
    press("Listo")
    saveElsewhere(1, 6, 3)
    expect(shown().slice(0, 2)).toEqual(["6", "3"])
    fireEvent.click(scoreButtons()[1])
    press("2")
    expect(saved()[0]).toEqual([6, 2])
  })

  it("leaves the keyboard to whoever is being typed into, and counts a held key once", () => {
    fireEvent.click(scoreButtons()[0])
    const outside = document.body.appendChild(document.createElement("div"))
    outside.innerHTML = `<input /><div role="dialog"><button></button></div>`
    fireEvent.keyDown(outside.querySelector("input")!, { key: "2" })
    fireEvent.keyDown(outside.querySelector("button")!, { key: "Escape" })
    outside.remove()
    expect(shown()[0]).toBe("sin cargar")
    expect(pad()).not.toBeNull()
    fireEvent.keyDown(window, { key: "5" })
    fireEvent.keyDown(window, { key: "5", repeat: true })
    expect(shown().slice(0, 2)).toEqual(["5", "sin cargar"])
  })

  it("moves the focus to the pad and back, and says which number is in", () => {
    fireEvent.click(scoreButtons()[0])
    expect(pad()).toHaveFocus()
    press("6")
    act(() => vi.advanceTimersByTime(1000))
    fireEvent.click(scoreButtons()[0])
    expect(within(pad()!).getByRole("button", { name: "6" })).toHaveAttribute("aria-pressed", "true")
    pad()!.focus()
    press("Listo")
    expect(screen.getByRole("button", { name: "Cargar resultados" })).toHaveFocus()
  })

  const tap = (el: HTMLElement, clientX: number, clientY: number) =>
    fireEvent.click(el, { detail: 1, clientX, clientY })
  const key = (name: string) => within(pad()!).getByRole("button", { name })
  /** jsdom has no layout: the keys take the lower half of a phone. */
  const placeKeys = () => {
    key("3").parentElement!.getBoundingClientRect = () => new DOMRect(16, 530, 358, 236)
  }
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

  it("types every number that follows Cargar resultados, however fast", () => {
    tap(screen.getByRole("button", { name: "Cargar resultados" }), 195, 804)
    wait(300)
    tap(key("0"), 195, 742)
    wait(120)
    tap(key("6"), 317, 622)
    wait(120)
    tap(key("6"), 317, 622)
    wait(120)
    tap(key("9"), 317, 660)
    expect(saved()).toEqual([[0, 6], [6, 9]])
  })

  it("a double tap on a score doesn't type the key that comes up there", () => {
    const keys = () => key("3").parentElement!
    tap(scoreButtons()[0], 326, 628)
    for (let i = 0; i < 2; i++) {
      wait(250)
      expect(keys()).toHaveClass("opacity-40")
      tap(key("3"), 326, 628)
    }
    expect(shown()[0]).toBe("sin cargar")
    wait(360)
    expect(keys()).not.toHaveClass("opacity-40")
    tap(key("3"), 326, 628)
    tap(key("3"), 326, 628)
    expect(saved()[0]).toEqual([3, 3])
  })

  it("numbers typed after the pad has closed don't open a result to correct it", () => {
    tap(screen.getByRole("button", { name: "Cargar resultados" }), 195, 804)
    saveElsewhere(2, 6, 4)
    wait(400)
    placeKeys()
    tap(key("6"), 317, 622)
    tap(key("3"), 317, 562)
    expect(pad()).toBeNull()
    for (let i = 0; i < 3; i++) {
      wait(1000)
      tap(scoreButtons()[3], 200, 650)
    }
    expect(pad()).toBeNull()
    expect(scoreButtons()[3].closest("[data-resting]")).not.toBeNull()
    wait(1100)
    expect(scoreButtons()[3].closest("[data-resting]")).toBeNull()
    tap(scoreButtons()[3], 200, 650)
    expect(pad()).not.toBeNull()
  })

  it("nor in the next round, when another phone moves on", () => {
    tap(screen.getByRole("button", { name: "Cargar resultados" }), 195, 804)
    wait(400)
    placeKeys()
    tap(key("6"), 317, 622)
    fireEvent.click(screen.getByRole("button", { name: "otro teléfono avanza" }))
    wait(900)
    tap(scoreButtons()[2], 200, 650)
    expect(pad()).toBeNull()
  })

  it("nor closes the round, when the button comes up where the keys were", () => {
    tap(screen.getByRole("button", { name: "Cargar resultados" }), 195, 804)
    saveElsewhere(2, 6, 4)
    wait(400)
    placeKeys()
    tap(key("6"), 317, 622)
    tap(key("3"), 317, 562)
    const next = () => screen.getByRole("button", { name: "Siguiente ronda" })
    wait(1000)
    tap(screen.getByRole("main"), 200, 650)
    for (let i = 0; i < 3; i++) {
      wait(1000)
      tap(next(), 317, 562)
      expect(next()).toHaveAttribute("aria-disabled", "true")
    }
    expect(current.currentRound).toBe(0)
    wait(1200)
    tap(next(), 317, 562)
    expect(current.currentRound).toBe(1)
  })

  it("a score where the keys were opens soon after typing the whole round", () => {
    tap(screen.getByRole("button", { name: "Cargar resultados" }), 195, 804)
    wait(400)
    placeKeys()
    for (const n of ["6", "3", "4", "6"]) tap(key(n), 60, 560)
    expect(pad()).toBeNull()
    wait(400)
    tap(scoreButtons()[3], 200, 650)
    expect(pad()).not.toBeNull()
  })

  it("coming back with the round strip doesn't hold the next step for longer", () => {
    fireEvent.click(screen.getByRole("button", { name: "otro teléfono avanza" }))
    saveElsewhere(1, 6, 4)
    saveElsewhere(2, 6, 4)
    wait(1000)
    tap(screen.getByRole("button", { name: /^Ronda 1/ }), 40, 200)
    wait(1000)
    tap(screen.getByRole("button", { name: /^Ronda 2/ }), 90, 200)
    wait(900)
    tap(screen.getByRole("button", { name: "Siguiente ronda" }), 195, 804)
    expect(current.currentRound).toBe(2)
  })

  it("a score away from the keys, or after Listo, opens at once", () => {
    tap(screen.getByRole("button", { name: "Cargar resultados" }), 195, 804)
    wait(400)
    placeKeys()
    for (const n of ["6", "3", "4", "6"]) tap(key(n), 60, 560)
    expect(pad()).toBeNull()
    wait(50)
    tap(scoreButtons()[0], 326, 300)
    expect(pad()).not.toBeNull()
    placeKeys()
    tap(key("Listo"), 340, 800)
    tap(scoreButtons()[2], 200, 650)
    expect(pad()).not.toBeNull()
  })

  it.each([400, 700, 1000])("slow taps on a saved score, %i ms apart, don't replace it", (gap) => {
    saveElsewhere(1, 6, 4)
    tap(scoreButtons()[0], 326, 628)
    for (let i = 0; i < 3; i++) {
      wait(gap)
      tap(key("3"), 326, 628)
    }
    expect(saved()[0]).toEqual([6, 4])
    wait(1150)
    tap(key("3"), 326, 628)
    expect(saved()[0]).toEqual([3, 4])
  })

  it("a key that isn't under the thumb corrects a saved score at once", () => {
    saveElsewhere(1, 6, 4)
    tap(scoreButtons()[0], 326, 628)
    wait(150)
    tap(key("7"), 60, 700)
    wait(150)
    tap(key("3"), 326, 628)
    expect(saved()[0]).toEqual([7, 3])
  })

  it("a double tap on the first key of a correction leaves the other team alone", () => {
    saveElsewhere(1, 6, 4)
    tap(scoreButtons()[0], 326, 300)
    wait(400)
    for (let i = 0; i < 3; i++) {
      tap(key("7"), 60, 700)
      wait(200)
    }
    expect(saved()[0]).toEqual([7, 4])
    wait(400)
    tap(key("7"), 60, 700)
    expect(saved()[0]).toEqual([7, 7])
  })

  it.each([1, 2, 3])("a run of %i more taps on Volver doesn't close the round", (more) => {
    fireEvent.click(screen.getByRole("button", { name: "otro teléfono avanza" }))
    saveElsewhere(1, 6, 4)
    saveElsewhere(2, 6, 4)
    wait(1000)
    tap(screen.getByRole("button", { name: /^Ronda 1/ }), 40, 200)
    wait(1000)
    tap(screen.getByRole("button", { name: "Volver a la ronda en juego" }), 195, 804)
    for (let i = 0; i < more; i++) {
      wait(1000)
      tap(screen.getByRole("button", { name: "Siguiente ronda" }), 195, 804)
    }
    expect(current.currentRound).toBe(1)
  })

  it("a round completed by another phone isn't closed by the tap on its way", () => {
    saveElsewhere(1, 6, 4)
    saveElsewhere(2, 6, 4)
    fireEvent.click(screen.getByRole("button", { name: "Siguiente ronda" }))
    expect(current.currentRound).toBe(0)
  })
})
