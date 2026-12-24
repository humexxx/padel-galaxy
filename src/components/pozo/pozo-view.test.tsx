// @vitest-environment jsdom
import * as React from "react"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { DEFAULT_CONFIG, createPozo, finishPozo, startPozo } from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ user: { uid: "owner-1" }, isAdmin: true }),
}))
vi.mock("@/lib/groups", () => ({ syncGroupParticipants: vi.fn() }))
vi.mock("@/lib/storage", () => ({ fillMissingScores: vi.fn() }))
vi.mock("@/components/pozo/pozo-header", () => ({
  PozoHeader: ({ subtitle, onFinish }: { subtitle: string; onFinish?: () => void }) => (
    <>
      <p>{subtitle}</p>
      {onFinish && <button onClick={onFinish}>menú: finalizar</button>}
    </>
  ),
}))

import { PozoView } from "./pozo-view"

function draft(): Pozo {
  return createPozo({
    name: "Test",
    ownerId: "owner-1",
    players: Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` })),
    config: { ...DEFAULT_CONFIG, courts: 2 },
  })
}

let current: Pozo

function Page({ initial }: { initial: Pozo }) {
  const [pozo, setPozo] = React.useState(initial)
  React.useEffect(() => {
    current = pozo
  })
  return (
    <main id="contenido" tabIndex={-1}>
      <PozoView pozo={pozo} onUpdate={setPozo} />
    </main>
  )
}

const TAP = { detail: 1, clientX: 195, clientY: 790 }
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }), TAP)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const scrollTo = vi.fn()

function open(pozo: Pozo) {
  render(
    <MemoryRouter>
      <Page initial={pozo} />
    </MemoryRouter>,
  )
  document.getElementById("contenido")!.scrollTo = scrollTo
}

describe("moving a pozo forward", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    scrollTo.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("a double tap never takes two steps", () => {
    open(draft())
    // The first half was on "Crear pozo", in the form.
    tap("Comenzar pozo")
    expect(current.status).toBe("draft")
    wait(1000)
    tap("Comenzar pozo")
    wait(300)
    tap("Empezar a jugar")
    expect(current.status).toBe("warmup")
    wait(1200)
    tap("Empezar a jugar")
    expect(current.status).toBe("playing")
  })

  it("every step starts at the top of the page, with the focus still in it", () => {
    open(draft())
    wait(1000)
    for (const step of ["Comenzar pozo", "Empezar a jugar"]) {
      scrollTo.mockClear()
      screen.getByRole("button", { name: step }).focus()
      tap(step)
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
      expect(document.getElementById("contenido")).toHaveFocus()
      wait(1200)
    }
  })

  it("asks before finishing ahead of time, and finishes once", () => {
    open(startPozo(draft()))
    wait(1000)
    tap("menú: finalizar")
    const question = screen.getByRole("dialog", { name: "¿Finalizar el pozo ahora?" })
    expect(current.status).toBe("warmup")
    fireEvent.click(within(question).getByRole("button", { name: "Finalizar pozo" }), TAP)
    expect(current.status).toBe("finished")
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
  })

  it("says the year of a pozo that isn't from this one", () => {
    vi.setSystemTime(new Date(2026, 11, 23))
    const finished = finishPozo(startPozo(draft()))
    open({ ...finished, finishedAt: new Date(2024, 11, 16, 21).getTime() })
    expect(screen.getByText(/^16 de diciembre de 2024 · 8 jugadores/)).toBeInTheDocument()
  })
})
