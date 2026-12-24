// @vitest-environment jsdom
import * as React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FirebaseError } from "firebase/app"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { normalizeName, type PlayerRecord } from "@/lib/players"

const { roster, usePlayers, mergePlayers, toast } = vi.hoisted(() => {
  const roster = { players: [] as unknown[], hydrated: true }
  return {
    roster,
    usePlayers: vi.fn(() => roster),
    mergePlayers: vi.fn(),
    toast: { success: vi.fn(), error: vi.fn() },
  }
})

vi.mock("@/hooks/use-players", () => ({ usePlayers }))
vi.mock("@/lib/players-merge", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/players-merge")>()),
  mergePlayers,
}))
vi.mock("sonner", () => ({ toast }))

import { MergeDialog } from "./merge-dialog"

function player(name: string, extra: Partial<PlayerRecord> = {}): PlayerRecord {
  return {
    id: name,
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

const JUAN = player("Juan Pérez")
const JUAN_P = player("Juan P")
const LUCIA = player("Lucía Gómez", { linkedUid: "u-lucia" })
const MARTIN = player("Martín Sosa", { linkedUid: "u-martin" })
const PEDRO = player("Pedro Paz")

function Harness({ target }: { target: PlayerRecord }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir</button>
      <MergeDialog player={target} open={open} onOpenChange={setOpen} />
    </>
  )
}

async function openPicker(target: PlayerRecord) {
  const user = userEvent.setup()
  render(<Harness target={target} />)
  await user.click(screen.getByRole("button", { name: "Abrir" }))
  await screen.findByRole("dialog", { name: "¿Cuál es el duplicado?" })
  return user
}

const option = (name: string | RegExp) => screen.getByRole("option", { name })
const question = (name: string) => screen.findByRole("dialog", { name })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  roster.players = [MARTIN, JUAN, LUCIA, PEDRO, JUAN_P]
  roster.hydrated = true
  mergePlayers.mockResolvedValue({ pozosUpdated: 3 })
})

describe("<MergeDialog />", () => {
  it("doesn't load the roster until someone wants to merge", async () => {
    const user = userEvent.setup()
    render(<Harness target={JUAN} />)
    expect(usePlayers).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Abrir" }))
    expect(usePlayers).toHaveBeenCalled()
  })

  it("suggests the likely ones first and never the player themselves", async () => {
    await openPicker(JUAN)
    const likely = screen.getByRole("group", { name: "Se parecen" })
    expect(within(likely).getAllByRole("option")).toHaveLength(1)
    expect(within(likely).getByText("Juan P")).toBeVisible()
    const rest = screen.getByRole("group", { name: "Todos" })
    expect(within(rest).getAllByRole("option")).toHaveLength(3)
    expect(screen.queryByText("Juan Pérez")).toBeNull()
  })

  it("asks first, then moves the duplicate into this player", async () => {
    const user = await openPicker(JUAN)
    await user.click(option(/Juan P/))

    const dialog = await question("¿Fusionar a Juan P con Juan Pérez?")
    expect(dialog).toHaveTextContent(
      "Todos los pozos y resultados de Juan P pasan a Juan Pérez, y Juan P se elimina de los jugadores. No se puede deshacer.",
    )
    expect(mergePlayers).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: "Fusionar" }))
    expect(mergePlayers).toHaveBeenCalledExactlyOnceWith(JUAN_P, JUAN)
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Juan P se fusionó con Juan Pérez", {
      description: "3 pozos actualizados",
    })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("says so when the duplicate's account moves too", async () => {
    const user = await openPicker(JUAN)
    await user.click(option(/Martín Sosa/))
    expect(await question("¿Fusionar a Martín Sosa con Juan Pérez?")).toHaveTextContent(
      "Los pozos, los resultados y la cuenta de Martín Sosa pasan a Juan Pérez",
    )
  })

  it("goes back to pick another one, with the search as it was", async () => {
    const user = await openPicker(JUAN)
    await user.type(screen.getByPlaceholderText("Buscar jugador…"), "paz")
    await user.click(option(/Pedro Paz/))
    await user.click(await screen.findByRole("button", { name: "Elegir otro" }))

    await question("¿Cuál es el duplicado?")
    expect(screen.getByPlaceholderText("Buscar jugador…")).toHaveValue("paz")
    expect(mergePlayers).not.toHaveBeenCalled()
  })

  it("finds without accents, and says when there's nobody", async () => {
    const user = await openPicker(JUAN)
    const search = screen.getByPlaceholderText("Buscar jugador…")
    await user.type(search, "lucia gom")
    expect(screen.getAllByRole("option")).toHaveLength(1)
    expect(option(/Lucía Gómez/)).toBeVisible()
    await user.clear(search)
    await user.type(search, "zzz")
    expect(screen.queryByRole("option")).toBeNull()
    expect(screen.getByText("Ningún jugador coincide")).toBeVisible()
  })

  it("two players with different accounts can't become one", async () => {
    const user = await openPicker(MARTIN)
    const blocked = option(/Lucía Gómez/)
    expect(blocked).toHaveTextContent("Tiene otra cuenta, no se puede fusionar")
    expect(blocked).toHaveAttribute("aria-disabled", "true")
    await user.click(blocked)
    expect(screen.queryByRole("dialog", { name: /Fusionar/ })).toBeNull()
    expect(option(/Pedro Paz/)).toHaveAttribute("aria-disabled", "false")
  })

  it("says so in the question when it fails, ready to try again", async () => {
    mergePlayers.mockRejectedValueOnce(
      new FirebaseError("permission-denied", "Missing or insufficient permissions."),
    )
    const user = await openPicker(JUAN)
    await user.click(option(/Pedro Paz/))
    const dialog = await question("¿Fusionar a Pedro Paz con Juan Pérez?")
    const merge = () => within(dialog).getByRole("button", { name: "Fusionar" })
    await user.click(merge())

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "No se pudo fusionar. Probá de nuevo",
    )
    expect(toast.error).not.toHaveBeenCalled()

    await user.click(merge())
    expect(mergePlayers).toHaveBeenCalledTimes(2)
    expect(toast.success).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("forgets the failure when another one is picked", async () => {
    mergePlayers.mockRejectedValueOnce(new Error("No podés fusionar un jugador consigo mismo"))
    const user = await openPicker(JUAN)
    await user.click(option(/Pedro Paz/))
    await user.click(await screen.findByRole("button", { name: "Fusionar" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("No podés fusionar")

    await user.click(screen.getByRole("button", { name: "Elegir otro" }))
    await user.click(await screen.findByRole("option", { name: /Lucía Gómez/ }))
    await question("¿Fusionar a Lucía Gómez con Juan Pérez?")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("still says it failed when they left the page meanwhile", async () => {
    let fail = (_: Error) => {}
    mergePlayers.mockReturnValue(new Promise((_, reject) => (fail = reject)))
    const user = userEvent.setup()
    const { unmount } = render(<Harness target={JUAN} />)
    await user.click(screen.getByRole("button", { name: "Abrir" }))
    await user.click(await screen.findByRole("option", { name: /Pedro Paz/ }))
    await user.click(await screen.findByRole("button", { name: "Fusionar" }))
    unmount()

    fail(new Error("offline"))
    await waitFor(() => expect(toast.error).toHaveBeenCalledExactlyOnceWith("offline"))
  })

  it("can't be left or repeated while it's merging", async () => {
    let finish = (_: { pozosUpdated: number }) => {}
    mergePlayers.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const user = await openPicker(JUAN)
    await user.click(option(/Pedro Paz/))
    const dialog = await question("¿Fusionar a Pedro Paz con Juan Pérez?")
    await user.click(within(dialog).getByRole("button", { name: "Fusionar" }))

    for (const button of within(dialog).getAllByRole("button")) expect(button).toBeDisabled()
    await user.keyboard("{Escape}")
    expect(dialog).toBeVisible()

    finish({ pozosUpdated: 1 })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(toast.success).toHaveBeenCalledWith("Pedro Paz se fusionó con Juan Pérez", {
      description: "1 pozo actualizado",
    })
  })

  it("shows that the roster is on its way", async () => {
    roster.players = []
    roster.hydrated = false
    await openPicker(JUAN)
    expect(screen.getByRole("status")).toHaveTextContent("Cargando")
    expect(screen.queryByText("Ningún jugador coincide")).toBeNull()
  })
})
