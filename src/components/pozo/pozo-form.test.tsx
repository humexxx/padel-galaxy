// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { Toaster } from "sonner"

import { normalizeName, type PlayerRecord } from "@/lib/players"
import type { Pozo } from "@/lib/pozo/types"

// ---------- Mocks ----------

const mockNavigate = vi.fn()
const auth = {
  user: { uid: "owner-1", displayName: "Owner", email: "owner@example.com" },
  isAdmin: false,
}

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>()
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ ...auth, loading: false }),
}))

function makePlayer(id: string, name: string, overrides: Partial<PlayerRecord> = {}): PlayerRecord {
  return {
    id,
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

const ROSTER: PlayerRecord[] = [
  makePlayer("id-ana", "Ana"),
  makePlayer("id-bruno", "Bruno"),
  makePlayer("id-jose", "José Ramón"),
  makePlayer("id-lucia", "Lucía", { linkedUid: "uid-lucia" }),
  // What an admin also sees: another club's players.
  makePlayer("id-lucia-otro-club", "Lucia", { ownerId: "owner-2", linkedUid: "uid-otra" }),
  makePlayer("id-hugo-otro-club", "Hugo", { ownerId: "owner-2", linkedUid: "uid-hugo" }),
]

vi.mock("@/hooks/use-players", () => ({
  usePlayers: () => ({ players: ROSTER, hydrated: true }),
}))

const TEST_GROUP = {
  id: "group-test",
  ownerId: "owner-1",
  name: "Test",
  nameLower: "test",
  createdAt: 0,
  updatedAt: 0,
}
vi.mock("@/hooks/use-groups", () => ({
  useGroups: () => ({ groups: [TEST_GROUP], hydrated: true }),
}))

type CreateGroupInput = { id: string; ownerId: string; name: string }
const createGroupMock = vi.fn<(input: CreateGroupInput) => Promise<void>>(async () => undefined)
const syncGroupMock = vi.fn<(groupId: string, uids: string[]) => Promise<void>>(
  async () => undefined,
)
vi.mock("@/lib/groups", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/groups")>()
  return {
    ...actual,
    createGroup: (input: CreateGroupInput) => createGroupMock(input),
    syncGroupParticipants: (groupId: string, uids: string[]) => syncGroupMock(groupId, uids),
  }
})

type CreatePlayerInput = { id: string; ownerId: string; name: string }
const createPlayerMock = vi.fn<(input: CreatePlayerInput) => Promise<void>>(async () => undefined)
vi.mock("@/lib/players", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/players")>()
  return {
    ...actual,
    createPlayer: (input: CreatePlayerInput) => createPlayerMock(input),
  }
})

const savePozoMock = vi.fn<(pozo: Pozo) => Promise<void>>(async () => undefined)
let pastPozos: Pozo[] = []
// Full mock of /lib/storage. We can't use `importOriginal` here because
// the real module imports the Firestore SDK which needs an initialized
// `db` — the test runs without one and the SDK throws `_freezeSettings`
// on import. The form indirectly pulls in `usePozos`, which in turn
// imports the whole storage surface (subscribe* + save/remove), so each
// needs an inert stub or it'll break at hook-effect time.
const noopUnsub = () => undefined
vi.mock("@/lib/storage", () => ({
  savePozo: (pozo: Pozo) => savePozoMock(pozo),
  removePozo: async () => undefined,
  subscribePozo: () => noopUnsub,
  subscribeUserPozos: (_uid: string, onList: (pozos: Pozo[]) => void) => {
    onList(pastPozos)
    return noopUnsub
  },
  subscribeAllPozos: () => noopUnsub,
  subscribeParticipantPozos: (_uid: string, onList: (pozos: Pozo[]) => void) => {
    onList([])
    return noopUnsub
  },
}))

let generatedIdCounter = 0
vi.mock("firebase/firestore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/firestore")>()
  return {
    ...actual,
    // doc(collection(db, "players")).id → predictable, monotonically increasing
    doc: () => ({ id: `gen-${++generatedIdCounter}` }),
    collection: () => ({}),
  }
})

vi.mock("@/lib/firebase", () => ({
  db: {},
  auth: {},
}))

// Import AFTER mocks are declared so the form picks up the stubs.
import { PozoForm } from "./pozo-form"

// ---------- Helpers ----------

function renderForm() {
  const router = createMemoryRouter(
    [
      { path: "/pozos/nuevo", element: <PozoForm /> },
      { path: "/pozos", element: <p>Lista de pozos</p> },
    ],
    { initialEntries: ["/pozos/nuevo"] },
  )
  return render(
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>,
  )
}

const addButton = () => screen.getByRole("button", { name: /^Agregar jugadores/ })
const submitButton = () => screen.getByRole("button", { name: "Crear pozo" })

/** Opens the picker, unless something else already did. */
async function inPicker(user: UserEvent, act: (search: HTMLElement) => Promise<void>) {
  if (!screen.queryByRole("dialog")) await user.click(addButton())
  const dialog = within(await screen.findByRole("dialog", { name: "Agregar jugadores" }))
  await act(dialog.getByRole("combobox"))
  await user.click(dialog.getByRole("button", { name: "Listo" }))
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
}

/** Types each name and takes the first result: whoever has that name, or a
 *  player to create. */
const addByName = (user: UserEvent, ...names: string[]) =>
  inPicker(user, async (search) => {
    for (const name of names) await user.type(search, `${name}{Enter}`)
  })

const news = (count: number) => Array.from({ length: count }, (_, i) => `Nuevo ${i + 1}`)

async function savedPozo(): Promise<Pozo> {
  await waitFor(() => expect(savePozoMock).toHaveBeenCalledTimes(1))
  return savePozoMock.mock.calls[0][0]
}

beforeEach(() => {
  mockNavigate.mockReset()
  createPlayerMock.mockReset()
  createGroupMock.mockReset()
  syncGroupMock.mockReset()
  savePozoMock.mockReset()
  generatedIdCounter = 0
  pastPozos = []
  auth.isAdmin = false
})

// ---------- Tests ----------

describe("<PozoForm /> submit flow", () => {
  it("resolves players: existing-pick, dedup-by-name, and creates new players", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("button", { name: "Grupo" }))
    await user.click(await screen.findByRole("option", { name: "Test" }))

    await inPicker(user, async (search) => {
      // Two from the roster directly.
      await user.click(screen.getByRole("option", { name: "Ana" }))
      await user.click(screen.getByRole("option", { name: "Bruno" }))
      // A name that case/tilde-insensitively matches an existing player
      // ("jose ramon" → "José Ramón"): there is nobody to create, so Enter
      // takes the existing one.
      await user.type(search, "jose ramon")
      expect(screen.queryByRole("option", { name: /^Crear/ })).not.toBeInTheDocument()
      await user.keyboard("{Enter}")
      // Five brand-new players.
      for (const name of ["Carla", "Diego", "Eli", "Fede", "Gus"]) {
        await user.type(search, name)
        await user.click(screen.getByRole("option", { name: `Crear «${name}»` }))
      }
    })
    await user.click(submitButton())

    // 5 truly-new players → createPlayer called exactly 5 times.
    const pozo = await savedPozo()
    expect(createPlayerMock).toHaveBeenCalledTimes(5)

    // Each createPlayer call has the right ownerId and a fresh generated id.
    const newNames = createPlayerMock.mock.calls.map((c) => c[0].name)
    expect(newNames.sort()).toEqual(["Carla", "Diego", "Eli", "Fede", "Gus"])
    for (const [input] of createPlayerMock.mock.calls) {
      expect(input.ownerId).toBe("owner-1")
      expect(input.id).toMatch(/^gen-\d+$/)
    }

    // savePozo receives a pozo with all 8 players using REAL ids:
    //   3 from the existing roster + 5 freshly generated.
    expect(pozo.players).toHaveLength(8)
    expect(pozo.ownerId).toBe("owner-1")
    expect(pozo.groupId).toBe("group-test")

    const ids = pozo.players.map((p) => p.id)
    expect(ids).toContain("id-ana")
    expect(ids).toContain("id-bruno")
    expect(ids).toContain("id-jose")
    const newIds = ids.filter((id) => id.startsWith("gen-"))
    expect(newIds).toHaveLength(5)
    // All ids are unique — no player got the same id as another.
    expect(new Set(ids).size).toBe(8)

    // After save, go to the new pozo's detail page. Back from there doesn't
    // return to this form.
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(`/pozos/${pozo.id}`, { replace: true }),
    )
  })

  it("says how many players are missing and opens the picker to add them", async () => {
    const user = userEvent.setup()
    renderForm()
    expect(screen.getByText("Faltan 8 jugadores para llenar 2 canchas")).toBeInTheDocument()

    // Only 7 of the 8 players.
    await addByName(user, ...news(7))
    expect(screen.getByText("Falta 1 jugador para llenar 2 canchas")).toBeInTheDocument()
    await user.click(submitButton())
    expect(await screen.findByRole("dialog", { name: "Agregar jugadores" })).toBeInTheDocument()
    expect(savePozoMock).not.toHaveBeenCalled()

    await addByName(user, "Nuevo 8")
    expect(screen.getByText("8 jugadores en 2 canchas")).toBeInTheDocument()
    await user.click(submitButton())
    expect((await savedPozo()).players).toHaveLength(8)
  })

  it("on a wide screen ends in the header, with the summary beside the form", async () => {
    renderForm()
    const submit = submitButton()
    expect(submit.closest("form")).toBeNull()
    expect(submit).toHaveAttribute("form", document.querySelector("form")!.id)
    expect(submit).toHaveAccessibleDescription(/^Faltan 8 jugadores.*7 rondas · 14 partidos/)
    expect(screen.queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument()
    const order = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)
    expect(order.slice(-3)).toEqual([
      "Detalles",
      "Partidos y tiempo",
      expect.stringMatching(/^Opciones avanzadas/),
    ])
  })

  it("asks for more players when there are more courts, and never drops any", async () => {
    const user = userEvent.setup()
    renderForm()
    await addByName(user, ...news(10))
    expect(screen.getByText("10 jugadores, 2 descansan en cada ronda")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Más: Canchas" }))
    expect(screen.getByText("Faltan 2 jugadores para llenar 3 canchas")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Menos: Canchas" }))
    await user.click(submitButton())
    expect((await savedPozo()).players).toHaveLength(10)
  })

  it("blocks submit on duplicate names (normalized comparison)", async () => {
    const user = userEvent.setup()
    renderForm()
    // Both are different people for the app, but the table of the pozo would
    // show the same name twice.
    await inPicker(user, async () => {
      await user.click(screen.getByRole("option", { name: /^Lucía/ }))
      await user.click(screen.getByRole("option", { name: /^Lucia/ }))
    })
    await addByName(user, ...news(6))

    expect(screen.getByText("Hay nombres repetidos: Lucía")).toBeInTheDocument()
    expect(screen.getAllByText("Repetido")).toHaveLength(2)
    await user.click(submitButton())
    expect(
      await screen.findByText("Cargá a uno con el apellido para distinguirlos"),
    ).toBeInTheDocument()
    expect(savePozoMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Quitar a Lucia" }))
    await addByName(user, "Nuevo 7")
    await user.click(submitButton())
    await savedPozo()
  })

  it.each([
    ["chosen as a new one", true],
    ["left typed", false],
  ])("never takes another organizer's player for a typed name: %s", async (_, choose) => {
    const user = userEvent.setup()
    renderForm()
    await inPicker(user, async (search) => {
      await user.type(search, "Hugo")
      if (choose) await user.click(screen.getByRole("option", { name: "Crear «Hugo»" }))
    })
    await addByName(user, ...news(7))
    await user.click(submitButton())

    const pozo = await savedPozo()
    expect(createPlayerMock.mock.calls.map((c) => c[0].name)).toContain("Hugo")
    expect(pozo.players.map((p) => p.id)).not.toContain("id-hugo-otro-club")
    expect(pozo.linkedUids ?? []).toEqual([])
  })

  it("creates the group that was typed and shares it with the linked players", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    syncGroupMock.mockRejectedValue(new Error("offline"))
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("button", { name: "Grupo" }))
    await user.type(await screen.findByPlaceholderText("Buscar o crear…"), "Jueves")
    await user.click(screen.getByRole("option", { name: "Crear «Jueves»" }))
    await inPicker(user, async () => {
      await user.click(screen.getByRole("option", { name: /^Lucía/ }))
    })
    await addByName(user, ...news(7))
    await user.click(submitButton())

    const pozo = await savedPozo()
    expect(createGroupMock).toHaveBeenCalledExactlyOnceWith({
      id: pozo.groupId,
      ownerId: "owner-1",
      name: "Jueves",
    })
    expect(pozo.linkedUids).toEqual(["uid-lucia"])
    expect(syncGroupMock).toHaveBeenCalledWith(pozo.groupId, ["uid-lucia"])
    // The pozo is saved by then, so a failure there doesn't stop anything.
    await waitFor(() => expect(mockNavigate).toHaveBeenCalled())
  })

  it("keeps everything in place when saving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    savePozoMock.mockRejectedValue(new Error("permission-denied"))
    const user = userEvent.setup()
    renderForm()
    await addByName(user, "Ana", ...news(7))
    await user.click(submitButton())

    expect(await screen.findByText("No se pudo guardar el pozo")).toBeInTheDocument()
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(submitButton()).toBeEnabled()
    expect(screen.getByRole("button", { name: "Quitar a Ana" })).toBeInTheDocument()
  })
})

describe("<PozoForm /> settings", () => {
  it("shows what the numbers come to while they change", async () => {
    const user = userEvent.setup()
    renderForm()
    expect(screen.getByText("7 rondas · 14 partidos de 12,1 min")).toBeInTheDocument()
    expect(screen.getByText("Todos con todos")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Menos: Partidos por jugador" }))
    for (let i = 0; i < 2; i++) {
      await user.click(screen.getByRole("button", { name: "Más: Duración" }))
    }
    expect(screen.getByText("6 rondas · 12 partidos de 15,8 min")).toBeInTheDocument()
    expect(screen.getByText("Con 7, todos con todos")).toBeInTheDocument()

    await user.click(screen.getByRole("switch", { name: "Calentamiento incluido" }))
    expect(screen.getByText("6 rondas · 12 partidos de 16,7 min")).toBeInTheDocument()

    await addByName(user, ...news(8))
    await user.click(submitButton())
    expect((await savedPozo()).config).toEqual({
      format: "americano",
      courts: 2,
      matchesPerPlayer: 6,
      totalDurationMin: 100,
      warmupMin: 5,
      warmupIncludedInTotal: false,
      algorithm: "balanced",
      allowRepeatPairs: false,
      finalRound: false,
    })
  })

  it("follows the default number of matches until another one is chosen", async () => {
    const user = userEvent.setup()
    renderForm()
    const matches = () =>
      within(screen.getByRole("group", { name: "Partidos por jugador" })).getByRole("status")
    const more = screen.getByRole("button", { name: "Más: Partidos por jugador" })
    expect(matches()).toHaveTextContent("7")

    await user.click(screen.getByRole("button", { name: "Más: Canchas" }))
    expect(matches()).toHaveTextContent("11")
    await user.click(more)
    await user.click(screen.getByRole("button", { name: "Menos: Canchas" }))
    expect(matches()).toHaveTextContent("12")

    // Changing the mode starts over: the number means something else.
    await user.click(screen.getByRole("radio", { name: "Por parejas" }))
    await user.click(screen.getByRole("radio", { name: "Americano" }))
    expect(matches()).toHaveTextContent("7")
  })

  it("doesn't let the warm-up take all the time", async () => {
    const user = userEvent.setup()
    renderForm()
    await addByName(user, ...news(8))
    for (let i = 0; i < 15; i++) {
      await user.click(screen.getByRole("button", { name: "Menos: Duración" }))
    }
    for (let i = 0; i < 2; i++) {
      await user.click(screen.getByRole("button", { name: "Más: Calentamiento" }))
    }
    expect(screen.getByText("El calentamiento no deja tiempo para jugar")).toBeInTheDocument()
    await user.click(submitButton())
    expect(
      await screen.findByText("Sumá duración o bajá el calentamiento"),
    ).toBeInTheDocument()
    expect(savePozoMock).not.toHaveBeenCalled()

    // On top of the total it takes nothing from it.
    await user.click(screen.getByRole("switch", { name: "Calentamiento incluido" }))
    await user.click(submitButton())
    await savedPozo()
  })

  it("needs a name", async () => {
    const user = userEvent.setup()
    renderForm()
    await addByName(user, ...news(8))
    const name = screen.getByRole("textbox", { name: "Nombre" })
    await user.clear(name)
    await user.click(submitButton())
    expect(screen.getByRole("alert")).toHaveTextContent("Ponele un nombre")
    expect(name).toHaveFocus()
    expect(savePozoMock).not.toHaveBeenCalled()

    await user.type(name, "Pozo del finde")
    await user.click(submitButton())
    expect((await savedPozo()).name).toBe("Pozo del finde")
  })
})

describe("<PozoForm /> por parejas", () => {
  const place = (pair: number, player: number) =>
    screen.getByRole("button", { name: `Pareja ${pair}, jugador ${player}` })
  const byPairs = (user: UserEvent) =>
    user.click(screen.getByRole("radio", { name: "Por parejas" }))

  it("saves fixed pairs alongside the players", async () => {
    const user = userEvent.setup()
    renderForm()
    await byPairs(user)
    await addByName(user, "Ana", "Bruno", "Carla", "Diego", "Eli", "Fede", "Gus", "Zoe")

    expect(screen.getByText("4 rondas con la final · 8 partidos de 21,3 min")).toBeInTheDocument()
    expect(
      within(screen.getByRole("group", { name: "Partidos por pareja" })).getByRole("status"),
    ).toHaveTextContent("3")
    await user.click(submitButton())

    const pozo = await savedPozo()
    expect(pozo.config.format).toBe("parejas")
    expect(pozo.config.matchesPerPlayer).toBe(3)
    expect(pozo.players).toHaveLength(8)
    expect(pozo.teams).toHaveLength(4)
    expect(pozo.teams![0]).toEqual({ playerA: "id-ana", playerB: "id-bruno" })
    // The rest in the order they were chosen too.
    const nameOf = new Map(pozo.players.map((p) => [p.id, p.name]))
    expect(pozo.teams!.map((t) => [nameOf.get(t.playerA), nameOf.get(t.playerB)])).toEqual([
      ["Ana", "Bruno"],
      ["Carla", "Diego"],
      ["Eli", "Fede"],
      ["Gus", "Zoe"],
    ])
    const teamIds = pozo.teams!.flatMap((t) => [t.playerA, t.playerB])
    expect(teamIds.sort()).toEqual(pozo.players.map((p) => p.id).sort())
    // Pairs come with a final by default: 3 rounds + the final.
    expect(pozo.config.finalRound).toBe(true)
    expect(pozo.totalRounds).toBe(4)
  })

  it("blocks a pair with only one player", async () => {
    const user = userEvent.setup()
    renderForm()
    await byPairs(user)
    await addByName(user, "A1", "A2", "B1", "B2", "C1", "C2", "D1")

    expect(screen.getByText(/A la pareja 4 le falta un jugador/i)).toBeInTheDocument()
    await user.click(submitButton())
    expect(savePozoMock).not.toHaveBeenCalled()
    // The picker, which asks for precisely that player.
    const dialog = await screen.findByRole("dialog", { name: "Agregar jugadores" })
    expect(within(dialog).getByText("¿Con quién juega D1?")).toBeInTheDocument()
  })

  it("changes one place without touching the rest", async () => {
    const user = userEvent.setup()
    renderForm()
    await byPairs(user)
    await addByName(user, "Ana", "Bruno", "Carla")

    await user.click(place(1, 2))
    const list = within(await screen.findByRole("listbox"))
    // Ana already plays. Bruno is the one in this place.
    expect(list.queryByRole("option", { name: "Ana" })).not.toBeInTheDocument()
    expect(list.getByRole("option", { name: "Bruno" })).toHaveAttribute("aria-selected", "true")
    await user.click(list.getByRole("option", { name: "José Ramón" }))

    expect(place(1, 1)).toHaveAccessibleDescription("Ana")
    expect(place(1, 2)).toHaveAccessibleDescription("José Ramón")
    expect(place(2, 1)).toHaveAccessibleDescription("Carla Nuevo")
    expect(place(2, 2)).toHaveAccessibleDescription("Elegir compañero")

    await user.click(screen.getByRole("button", { name: "Quitar pareja 1" }))
    expect(place(1, 1)).toHaveAccessibleDescription("Carla Nuevo")
  })

  it("blocks a name typed again in another place", async () => {
    const user = userEvent.setup()
    renderForm()
    await byPairs(user)
    await addByName(user, "Ana", ...news(6))
    // Ana isn't offered in place 8, so typing her name creates a namesake.
    await user.click(place(4, 2))
    await user.type(await screen.findByRole("combobox"), "ana")
    await user.click(screen.getByRole("option", { name: "Crear «ana»" }))

    expect(screen.getByText("Hay nombres repetidos: Ana")).toBeInTheDocument()
    await user.click(submitButton())
    expect(savePozoMock).not.toHaveBeenCalled()
  })

  it("keeps the players when the mode changes, in both directions", async () => {
    const user = userEvent.setup()
    renderForm()
    await addByName(user, "Ana", "Bruno", "Carla")
    await byPairs(user)
    expect(place(1, 2)).toHaveAccessibleDescription("Bruno")
    expect(place(2, 1)).toHaveAccessibleDescription("Carla Nuevo")
    await user.click(screen.getByRole("radio", { name: "Americano" }))
    for (const name of ["Ana", "Bruno", "Carla"]) {
      expect(screen.getByRole("button", { name: `Quitar a ${name}` })).toBeInTheDocument()
    }
  })

  it("turns the final round on for pairs and off for americano", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("button", { name: /Opciones avanzadas/ }))
    const finalSwitch = () => screen.getByRole("switch", { name: /Ronda final/i })
    expect(finalSwitch()).not.toBeChecked()
    await byPairs(user)
    expect(finalSwitch()).toBeChecked()
    await user.click(screen.getByRole("radio", { name: "Americano" }))
    expect(finalSwitch()).not.toBeChecked()
  })

  it("doesn't offer snake, which needs rotating partners", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("button", { name: /Opciones avanzadas/ }))
    await user.click(screen.getByRole("radio", { name: "Snake" }))
    expect(screen.getByRole("switch", { name: /Repetir parejas/i })).toBeInTheDocument()

    await byPairs(user)
    expect(screen.queryByRole("radio", { name: "Snake" })).not.toBeInTheDocument()
    expect(screen.queryByText(/Repetir parejas/i)).not.toBeInTheDocument()
    expect(screen.getByText(/Contra quién juega cada pareja/i)).toBeInTheDocument()
    // It was on snake: by pairs that is the balanced one.
    expect(screen.getByRole("radio", { name: "Balanceado" })).toBeChecked()
  })
})

describe("<PozoForm /> shortcuts", () => {
  it("starts from the last pozo's players, and can undo it", async () => {
    pastPozos = [
      {
        id: "last",
        ownerId: "owner-1",
        createdAt: 1,
        config: { courts: 3 },
        players: ROSTER.slice(0, 3).map(({ id, name }) => ({ id, name })),
      } as Pozo,
    ]
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("button", { name: /^Repetir los 3 del último pozo/ }))
    expect(screen.getByText("Faltan 9 jugadores para llenar 3 canchas")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Quitar a José Ramón" })).toBeInTheDocument()

    await user.click(await screen.findByRole("button", { name: "Deshacer" }))
    expect(screen.getByText("Faltan 8 jugadores para llenar 2 canchas")).toBeInTheDocument()
  })

  it("fills the free places with test players, for admins only", async () => {
    const user = userEvent.setup()
    const { unmount } = renderForm()
    expect(screen.queryByRole("button", { name: "Más opciones" })).not.toBeInTheDocument()
    unmount()

    auth.isAdmin = true
    renderForm()
    await addByName(user, "Ana")
    await user.click(screen.getByRole("button", { name: "Más opciones" }))
    await user.click(
      await screen.findByRole("menuitem", { name: "Completar con jugadores de prueba" }),
    )
    expect(screen.getByText("8 jugadores en 2 canchas")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Quitar a Ana" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Quitar a Test 7" })).toBeInTheDocument()
  })
})

describe("<PozoForm /> on the way out", () => {
  it("leaves at once when there is nobody to lose", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("link", { name: "Volver" }))
    expect(await screen.findByText("Lista de pozos")).toBeInTheDocument()
  })

  it("looks in Historial for what is typed in the top search", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.type(screen.getByRole("searchbox"), "martes{Enter}")
    expect(mockNavigate).toHaveBeenCalledExactlyOnceWith("/historial?q=martes")
  })

  it("asks before throwing away the chosen players", async () => {
    const user = userEvent.setup()
    renderForm()
    await addByName(user, "Ana")
    await user.click(screen.getByRole("link", { name: "Volver" }))
    await user.click(await screen.findByRole("button", { name: "Seguir editando" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: "Quitar a Ana" })).toBeInTheDocument()

    await user.click(screen.getByRole("link", { name: "Volver" }))
    await user.click(await screen.findByRole("button", { name: "Descartar" }))
    expect(await screen.findByText("Lista de pozos")).toBeInTheDocument()
  })
})
