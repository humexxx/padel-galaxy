// @vitest-environment jsdom
import * as React from "react"
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { PlayerPicker } from "@/components/pozo/form/player-picker"
import { nextSlot, removePlayer, setPlayer } from "@/components/pozo/form/slots"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { normalizeName, type PlayerRecord } from "@/lib/players"

function makePlayer(name: string, overrides: Partial<PlayerRecord> = {}): PlayerRecord {
  return {
    id: `id-${name}`,
    ownerId: "owner-1",
    name,
    nameLower: normalizeName(name),
    linkedUid: null,
    invitedEmail: null,
    invitedAt: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

const ROSTER = [
  makePlayer("Ana"),
  makePlayer("Bruno"),
  makePlayer("Carla"),
  makePlayer("Diego"),
  makePlayer("José Ramón"),
  makePlayer("Mariana"),
  makePlayer("Hugo", { id: "id-hugo-otro-club", ownerId: "owner-2" }),
]

type HarnessProps = { byPairs?: boolean; players?: PlayerRecord[]; recentIds?: Set<string> }

function Harness({ byPairs = false, players = ROSTER, recentIds }: HarnessProps) {
  const [open, setOpen] = React.useState(false)
  const [slots, setSlots] = React.useState<PlayerSelection[]>([])
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir</button>
      <PlayerPicker
        open={open}
        onOpenChange={setOpen}
        slots={slots}
        byPairs={byPairs}
        players={players}
        recentIds={recentIds}
        ownerId="owner-1"
        onAdd={(p) => setSlots((curr) => setPlayer(curr, nextSlot(curr, byPairs), p))}
        onRemove={(i) => setSlots((curr) => removePlayer(curr, i, byPairs))}
        progress="0 de 8"
        hint="Faltan 8"
        complete={false}
      />
      <output data-testid="slots">
        {slots.map((s) => (s.name ? `${s.id ?? "null"}:${s.name}` : "-")).join(" ")}
      </output>
    </>
  )
}

async function openPicker(props: HarnessProps = {}) {
  const user = userEvent.setup()
  render(<Harness {...props} />)
  await user.click(screen.getByRole("button", { name: "Abrir" }))
  return user
}

const chosen = () => screen.getByTestId("slots").textContent
const field = () => screen.getByRole("combobox")
const option = (name: string | RegExp) => screen.getByRole("option", { name })
const createOption = () => screen.queryByRole("option", { name: /^Crear/ })

// A second tap right after choosing from a search is ignored: time has to
// pass between the ones that count.
const wait = () => vi.setSystemTime(Date.now() + 1000)

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"] }))
afterEach(() => void vi.useRealTimers())

describe("<PlayerPicker>", () => {
  it("adds with one tap, takes out with another, and stays open", async () => {
    const user = await openPicker()

    await user.click(option("Ana"))
    await user.click(option("Bruno"))
    expect(chosen()).toBe("id-Ana:Ana id-Bruno:Bruno")
    expect(option("Ana")).toHaveAttribute("aria-selected", "true")
    expect(option("Carla")).toHaveAttribute("aria-selected", "false")

    await user.click(option("Ana"))
    expect(chosen()).toBe("id-Bruno:Bruno")
    expect(option("Ana")).toHaveAttribute("aria-selected", "false")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })

  it("takes someone out with the × of their chip", async () => {
    const user = await openPicker()
    await user.click(option("Ana"))
    await user.click(option("Bruno"))
    await user.click(screen.getByRole("button", { name: "Quitar a Ana" }))
    expect(chosen()).toBe("id-Bruno:Bruno")
  })

  it("chooses the first result with Enter, ready for the next name", async () => {
    const user = await openPicker()

    // "Ana" before "Mariana", which has it in the middle.
    await user.type(field(), "ana{Enter}")
    expect(field()).toHaveValue("")
    expect(field()).toHaveFocus()
    await user.keyboard("jose ramon{Enter}Zoe{Enter}")
    expect(chosen()).toBe("id-Ana:Ana id-José Ramón:José Ramón null:Zoe")
  })

  it("clears the search after a tap too, and keeps the focus", async () => {
    const user = await openPicker()
    await user.type(field(), "car")
    await user.click(option("Carla"))
    expect(chosen()).toBe("id-Carla:Carla")
    expect(field()).toHaveValue("")
    expect(field()).toHaveFocus()
  })

  it("ignores the second tap of a double tap on a result", async () => {
    const user = await openPicker()
    await user.type(field(), "car")
    await user.click(option("Carla"))
    await user.click(option("Ana"))
    expect(chosen()).toBe("id-Carla:Carla")
    wait()
    await user.click(option("Ana"))
    expect(chosen()).toBe("id-Carla:Carla id-Ana:Ana")
  })

  it("creates the name that was typed", async () => {
    const user = await openPicker()
    await user.type(field(), "  Zoe  ")
    await user.click(option("Crear «Zoe»"))
    expect(chosen()).toBe("null:Zoe")
    expect(screen.getByRole("button", { name: "Quitar a Zoe" })).toBeInTheDocument()
  })

  it("never leaves the same person in twice", async () => {
    const user = await openPicker()
    await user.type(field(), "ana{Enter}Zoé{Enter}")
    expect(chosen()).toBe("id-Ana:Ana null:Zoé")

    // Neither the saved player nor the typed name can be created again…
    await user.type(field(), "ANA")
    expect(createOption()).not.toBeInTheDocument()
    await user.clear(field())
    await user.type(field(), "zoe")
    expect(createOption()).not.toBeInTheDocument()
    expect(option("Zoé")).toHaveAttribute("aria-selected", "true")

    // …and Enter, which takes the first result without looking, doesn't
    // take them out either. It says so until the next name is typed.
    await user.keyboard("{Enter}")
    expect(chosen()).toBe("id-Ana:Ana null:Zoé")
    expect(screen.getByText("Zoé ya está")).toBeInTheDocument()
    await user.keyboard("b")
    expect(screen.queryByText("Zoé ya está")).not.toBeInTheDocument()
  })

  it("lets a namesake of another organizer's player be created", async () => {
    const user = await openPicker()
    await user.type(field(), "Hugo")
    expect(option("Hugo")).toBeInTheDocument()
    await user.click(option("Crear «Hugo»"))
    expect(chosen()).toBe("null:Hugo")
  })

  it("lists the ones who played last first", async () => {
    await openPicker({ recentIds: new Set(["id-Diego", "id-Bruno"]) })
    const recent = within(screen.getByRole("group", { name: "Recientes" }))
    expect(recent.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "DDiego",
      "BBruno",
    ])
    const others = within(screen.getByRole("group", { name: "Otros jugadores" }))
    expect(others.getAllByRole("option")).toHaveLength(ROSTER.length - 2)
  })

  it("doesn't lose a name left typed, unless it could be several people", async () => {
    const user = await openPicker()
    const done = () => user.click(screen.getByRole("button", { name: "Listo" }))
    const reopen = () => user.click(screen.getByRole("button", { name: "Abrir", hidden: true }))

    await user.type(field(), "Zoe")
    await done()
    expect(chosen()).toBe("null:Zoe")

    await reopen()
    expect(field()).toHaveValue("")
    await user.type(field(), "carla")
    await done()
    expect(chosen()).toBe("null:Zoe id-Carla:Carla")

    await reopen()
    await user.type(field(), "ar")
    await done()
    expect(chosen()).toBe("null:Zoe id-Carla:Carla")
  })

  it("clears the search with Escape, then closes and gives the focus back", async () => {
    const user = await openPicker()
    await user.type(field(), "ana{Escape}")
    expect(field()).toHaveValue("")
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: "Abrir" })).toHaveFocus()
  })

  it("puts the phone's keyboard away with Enter once nothing is typed", async () => {
    const user = await openPicker()
    await user.type(field(), "Zoe{Enter}{Enter}")
    expect(field()).toHaveFocus()

    document.documentElement.dataset.keyboard = "open"
    await user.keyboard("Walter{Enter}")
    expect(field()).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(field()).not.toHaveFocus()
    delete document.documentElement.dataset.keyboard
  })

  it("asks for names when there is nobody to choose from", async () => {
    const user = await openPicker({ players: [] })
    expect(screen.getByText("Escribí los nombres")).toBeInTheDocument()
    expect(screen.queryByText("Tocá a los que juegan")).not.toBeInTheDocument()
    await user.type(field(), "Ana{Enter}")
    expect(chosen()).toBe("null:Ana")
  })

  it("makes the pairs in the order they are chosen, and fills a gap first", async () => {
    const user = await openPicker({ byPairs: true })
    for (const name of ["Ana", "Bruno", "Carla"]) await user.click(option(name))
    expect(option(/^Bruno/)).toHaveTextContent("Pareja 1")
    const second = within(screen.getByRole("group", { name: "Pareja 2" }))
    expect(second.getByText("Carla")).toBeInTheDocument()
    expect(second.getByText("Falta uno")).toBeInTheDocument()

    await user.click(option("Diego"))
    await user.click(option(/^Bruno/))
    expect(chosen()).toBe("id-Ana:Ana - id-Carla:Carla id-Diego:Diego")

    await user.type(field(), "Zoe{Enter}")
    expect(chosen()).toBe("id-Ana:Ana null:Zoe id-Carla:Carla id-Diego:Diego")
  })
})
