// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { AdminInvite } from "@/lib/admin-invites"
import type { UserProfile, UserRole } from "@/lib/user-profile"
import { AdminPage } from "@/routes/admin"

const state = vi.hoisted(() => ({
  admins: [] as unknown[],
  invites: [] as unknown[],
  users: [] as unknown[],
}))
const lib = vi.hoisted(() => ({
  setUserRole: vi.fn(),
  findUserByEmail: vi.fn(),
  findInvite: vi.fn(),
  createInvite: vi.fn(),
  deleteInvite: vi.fn(),
  saveAppSettings: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))

vi.mock("sonner", () => ({ toast }))
vi.mock("@/lib/firebase", () => ({ db: {}, auth: {} }))
vi.mock("@/lib/user-profile", () => ({
  setUserRole: lib.setUserRole,
  findUserByEmail: lib.findUserByEmail,
}))
vi.mock("@/lib/admin-invites", () => ({
  findInvite: lib.findInvite,
  createInvite: lib.createInvite,
  deleteInvite: lib.deleteInvite,
}))
vi.mock("@/lib/settings", () => ({ saveAppSettings: lib.saveAppSettings }))
vi.mock("@/contexts/auth-context", () => ({ useAuth: () => ({ user: { uid: "me" } }) }))
vi.mock("@/hooks/use-admins", () => ({
  useAdmins: () => ({ admins: state.admins, hydrated: true }),
}))
vi.mock("@/hooks/use-admin-invites", () => ({
  useAdminInvites: () => ({ invites: state.invites, hydrated: true }),
}))
vi.mock("@/hooks/use-cliente-users", () => ({
  useClienteUsers: () => ({ clientes: state.users, hydrated: true }),
}))
vi.mock("@/hooks/use-settings", () => ({
  useAppSettings: () => ({ settings: { signupsEnabled: true }, hydrated: true }),
}))

function person(uid: string, displayName: string, role: UserRole, emailVerified = true) {
  return {
    uid,
    email: `${uid}@example.com`,
    emailVerified,
    displayName,
    preferredSide: "any",
    role,
    createdAt: Date.now(),
    updatedAt: 0,
  } satisfies UserProfile
}

const invite: AdminInvite = {
  email: "nuevo@example.com",
  emailDisplay: "Nuevo@example.com",
  invitedAt: Date.now(),
  invitedBy: "me",
}

function open() {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <AdminPage />
    </MemoryRouter>,
  )
  return user
}

const menuOf = (name: string) =>
  screen.queryByRole("button", { name: `Más opciones para ${name}` })

async function choose(user: ReturnType<typeof userEvent.setup>, name: string, item: string) {
  await user.click(menuOf(name)!)
  await user.click(await screen.findByRole("menuitem", { name: item }))
}

const confirmation = (title: string) => screen.findByRole("dialog", { name: title })

beforeEach(() => {
  vi.resetAllMocks()
  lib.findInvite.mockResolvedValue(null)
  lib.findUserByEmail.mockResolvedValue(null)
  state.admins = [
    person("me", "Yo", "superadmin"),
    person("socia", "Socia", "superadmin"),
    person("ana", "Ana", "admin"),
  ]
  state.invites = [invite]
  state.users = [person("beto", "Beto", "player"), person("caro", "Caro", "player", false)]
})

describe("AdminPage", () => {
  it("only lets admins below superadmin be removed, and asks first", async () => {
    const user = open()
    expect(menuOf("Yo")).not.toBeInTheDocument()
    expect(menuOf("Socia")).not.toBeInTheDocument()

    await choose(user, "Ana", "Quitar como admin")
    const dialog = await confirmation("¿Quitar como admin?")
    expect(lib.setUserRole).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: "Quitar como admin" }))
    expect(lib.setUserRole).toHaveBeenCalledWith("ana", "player")
    expect(toast.success).toHaveBeenCalledWith("Ana ya no es admin")
  })

  it("never offers to remove oneself, whatever the role", () => {
    state.admins = [person("me", "Yo", "admin")]
    open()
    expect(menuOf("Yo")).not.toBeInTheDocument()
  })

  it("makes a verified account admin at once, with a way back", async () => {
    lib.findInvite.mockResolvedValue({ email: "beto@example.com" })
    const user = open()
    await choose(user, "Beto", "Hacer admin")

    expect(lib.setUserRole).toHaveBeenCalledWith("beto", "admin")
    await waitFor(() => expect(lib.deleteInvite).toHaveBeenCalledWith("beto@example.com"))

    const [, options] = toast.success.mock.calls[0]
    options.action.onClick()
    expect(lib.setUserRole).toHaveBeenLastCalledWith("beto", "player")
  })

  it("asks before trusting an account nobody verified", async () => {
    const user = open()
    await choose(user, "Caro", "Hacer admin")
    const dialog = await confirmation("¿Hacer admin a esta cuenta?")
    expect(dialog).toHaveTextContent("caro@example.com")
    expect(lib.setUserRole).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: "Hacer admin" }))
    expect(lib.setUserRole).toHaveBeenCalledWith("caro", "admin")
  })

  it("sends an invitation again, and asks before cancelling it", async () => {
    const user = open()
    await choose(user, "Nuevo@example.com", "Reenviar invitación")
    expect(lib.createInvite).toHaveBeenCalledWith({ email: "Nuevo@example.com", invitedBy: "me" })

    await choose(user, "Nuevo@example.com", "Cancelar invitación")
    const dialog = await confirmation("¿Cancelar la invitación?")
    expect(lib.deleteInvite).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole("button", { name: "Cancelar invitación" }))
    expect(lib.deleteInvite).toHaveBeenCalledWith("nuevo@example.com")
  })

  it("keeps the invite dialog open, with the reason, until the address works", async () => {
    const user = open()
    // The header's button. Next to it, the one that floats on phones.
    await user.click(screen.getAllByRole("button", { name: "Invitar administrador" })[0])
    const dialog = await screen.findByRole("dialog", { name: "Invitar administrador" })
    const send = within(dialog).getByRole("button", { name: "Invitar" })

    await user.click(send)
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Escribí el email")

    await user.type(within(dialog).getByRole("textbox", { name: "Email" }), "otra@example.com")
    await user.click(send)
    expect(lib.createInvite).toHaveBeenCalledWith({ email: "otra@example.com", invitedBy: "me" })
    expect(toast.success).toHaveBeenCalledWith("Invitación enviada a otra@example.com")
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
  })

  it("says that it failed in a snackbar when the dialog was closed before the answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    let fail = (_: Error) => {}
    lib.findUserByEmail.mockReturnValue(new Promise((_, reject) => (fail = reject)))
    const user = open()
    const openDialog = async () => {
      await user.click(screen.getAllByRole("button", { name: "Invitar administrador" })[0])
      return screen.findByRole("dialog", { name: "Invitar administrador" })
    }
    const dialog = await openDialog()
    await user.type(within(dialog).getByRole("textbox", { name: "Email" }), "otra@example.com")
    await user.click(within(dialog).getByRole("button", { name: "Invitar" }))
    await user.keyboard("{Escape}")
    await waitFor(() => expect(dialog).not.toBeInTheDocument())

    fail(new Error("offline"))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("No se pudo crear la invitación. Probá de nuevo."),
    )
    expect(within(await openDialog()).queryByRole("alert")).not.toBeInTheDocument()
  })

  it("searches every list at once, and offers to invite an address it doesn't find", async () => {
    const user = open()
    const search = screen.getByRole("searchbox", { name: "Buscar personas" })

    await user.type(search, "ana")
    expect(screen.getByRole("heading", { name: "Administradores (1)" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: /Usuarios/ })).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, "nadie@example.com")
    expect(screen.getByText("Nadie coincide")).toBeInTheDocument()
    const empty = document.querySelector<HTMLElement>("[data-slot=empty-state]")!
    await user.click(within(empty).getByRole("button", { name: "Invitar administrador" }))
    expect(await screen.findByRole("textbox", { name: "Email" })).toHaveValue("nadie@example.com")
  })

  it("opens and closes the sign-ups", async () => {
    const user = open()
    await user.click(screen.getByRole("switch", { name: "Permitir cuentas nuevas" }))
    expect(lib.saveAppSettings).toHaveBeenCalledWith({ signupsEnabled: false })
    expect(toast.success).toHaveBeenCalledWith("Registro cerrado")
  })
})
