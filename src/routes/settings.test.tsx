// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FirebaseError } from "firebase/app"
import { MemoryRouter } from "react-router"

import type { UserProfile } from "@/lib/user-profile"

// ---------- Mocks ----------

const mockUser = {
  uid: "owner-1",
  displayName: "Owner",
  email: "owner@example.com",
  photoURL: null,
  reload: vi.fn(async () => undefined),
  // Deleting a login needs a recent sign-in; tests adjust this per case.
  metadata: { lastSignInTime: new Date().toUTCString() as string | undefined },
}

const mockSignOut = vi.fn(async () => undefined)
const mockNavigate = vi.fn()

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>()
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({
    user: mockUser,
    isAdmin: false,
    isSuperAdmin: false,
    role: "player",
    loading: false,
    signInWithEmail: vi.fn(),
    signUpWithEmail: vi.fn(),
    signInWithGoogle: vi.fn(),
    signOut: mockSignOut,
  }),
}))

const savedProfile: UserProfile = {
  uid: "owner-1",
  email: "owner@example.com",
  displayName: "Owner",
  preferredSide: "any",
  role: "player",
  createdAt: 0,
  updatedAt: 0,
}

// What the Firestore stream has delivered so far. Null while it loads.
let profile: UserProfile | null = savedProfile

vi.mock("@/hooks/use-user-profile", () => ({
  useUserProfile: () => ({ profile, hydrated: profile !== null }),
}))

// vi.mock factories are hoisted above ordinary variables, so any mock we
// want to reference INSIDE a factory has to be declared via vi.hoisted.
// That gives us back the test handles (mockClear, toHaveBeenCalledWith) at
// runtime without TDZ errors during module init.
const {
  saveUserProfileMock,
  deleteUserProfileMock,
  updateProfileMock,
  deleteUserAuthMock,
  toastMock,
} = vi.hoisted(() => ({
  saveUserProfileMock: vi.fn<
    (input: {
      uid: string
      displayName?: string
      preferredSide?: string
    }) => Promise<void>
  >(async () => undefined),
  deleteUserProfileMock: vi.fn<(uid: string) => Promise<void>>(
    async () => undefined,
  ),
  updateProfileMock: vi.fn<(...args: unknown[]) => Promise<void>>(
    async () => undefined,
  ),
  deleteUserAuthMock: vi.fn<(...args: unknown[]) => Promise<void>>(
    async () => undefined,
  ),
  toastMock: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}))

vi.mock("sonner", () => ({ toast: toastMock }))

vi.mock("@/lib/user-profile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/user-profile")>()
  return {
    ...actual,
    saveUserProfile: saveUserProfileMock,
    deleteUserProfile: deleteUserProfileMock,
  }
})

// firebase/auth: stub the two functions Settings imports so we don't need
// a real auth instance. updateProfile + deleteUser are the only ones used.
vi.mock("firebase/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/auth")>()
  return {
    ...actual,
    updateProfile: updateProfileMock,
    deleteUser: deleteUserAuthMock,
  }
})

vi.mock("@/lib/firebase", () => ({
  db: {},
  auth: {},
}))

// Import AFTER the mocks so the page picks up the stubs.
import { SettingsPage } from "./settings"

function page() {
  return (
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>
  )
}

function renderPage() {
  const view = render(page())
  return {
    /** The profile changes in Firestore: another tab or another phone. */
    streamDelivers(patch: Partial<UserProfile>) {
      profile = { ...(profile ?? savedProfile), ...patch }
      view.rerender(page())
    },
  }
}

const nameRow = () => screen.getByRole("button", { name: /^Nombre/ })
const side = (name: string) => screen.getByRole("radio", { name })

async function openNameDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(nameRow())
  const dialog = await screen.findByRole("dialog")
  return {
    dialog,
    field: within(dialog).getByLabelText<HTMLInputElement>("Nombre"),
    save: within(dialog).getByRole("button", { name: "Guardar" }),
  }
}

beforeEach(() => {
  profile = savedProfile
  mockUser.metadata.lastSignInTime = new Date().toUTCString()
  vi.clearAllMocks()
  window.localStorage.clear()
})

// ---------- Tests ----------

describe("<SettingsPage />", () => {
  it("shows who is signed in and every setting on one page", () => {
    renderPage()
    expect(screen.getByRole("heading", { level: 1, name: "Configuración" })).toBeVisible()
    expect(nameRow()).toHaveTextContent("Owner")
    expect(screen.getAllByText("owner@example.com")[0]).toBeVisible()

    for (const title of ["Perfil", "Lado preferido", "Apariencia", "App", "Cuenta"]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeVisible()
    }
    // Three sides, and the profile's one is picked.
    expect(side("Cualquiera")).toBeChecked()
    expect(side("Drive (derecha)")).not.toBeChecked()
    expect(side("Revés (izquierda)")).not.toBeChecked()

    expect(screen.getByRole("radiogroup", { name: "Tema" })).toBeVisible()
    expect(screen.getByRole("switch", { name: "Estrellas fugaces" })).toBeVisible()
    expect(screen.getByRole("button", { name: /^Eliminar cuenta/ })).toBeVisible()
  })

  it("while the profile loads, no side is picked and none can be", async () => {
    profile = null
    const user = userEvent.setup()
    renderPage()
    expect(screen.queryByRole("radio", { name: "Cualquiera", checked: true })).toBeNull()
    await user.click(side("Drive (derecha)"))
    expect(saveUserProfileMock).not.toHaveBeenCalled()
  })

  describe("name", () => {
    it("opens with the saved name, and saving it unchanged writes nothing", async () => {
      const user = userEvent.setup()
      renderPage()
      const { field, save } = await openNameDialog(user)
      expect(field.value).toBe("Owner")

      await user.click(save)
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(saveUserProfileMock).not.toHaveBeenCalled()
      expect(updateProfileMock).not.toHaveBeenCalled()
    })

    it("saves a new name in the profile and in Firebase Auth", async () => {
      const user = userEvent.setup()
      renderPage()
      const { field, save } = await openNameDialog(user)
      await user.clear(field)
      await user.type(field, "  New Name ")
      await user.click(save)

      await waitFor(() => expect(saveUserProfileMock).toHaveBeenCalledTimes(1))
      // Only the name: the side may have changed on another device.
      expect(saveUserProfileMock).toHaveBeenCalledWith({
        uid: "owner-1",
        displayName: "New Name",
      })
      // displayName changed → updateProfile is called too so Firebase Auth
      // stays in sync.
      expect(updateProfileMock).toHaveBeenCalledWith(mockUser, { displayName: "New Name" })
      expect(mockUser.reload).toHaveBeenCalled()
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(toastMock.success).toHaveBeenCalledWith("Cambios guardados")
    })

    it("doesn't take an empty name, and says so", async () => {
      const user = userEvent.setup()
      renderPage()
      const { field, save } = await openNameDialog(user)
      await user.clear(field)
      await user.type(field, "   ")
      await user.click(save)

      expect(screen.getByRole("alert")).toHaveTextContent("El nombre no puede estar vacío")
      expect(field).toHaveFocus()
      expect(saveUserProfileMock).not.toHaveBeenCalled()
      expect(updateProfileMock).not.toHaveBeenCalled()
    })

    it("keeps what was typed when it can't be saved", async () => {
      vi.spyOn(console, "error").mockImplementationOnce(() => undefined)
      saveUserProfileMock.mockRejectedValueOnce(new Error("offline"))
      const user = userEvent.setup()
      renderPage()
      const { field, save } = await openNameDialog(user)
      await user.clear(field)
      await user.type(field, "New Name")
      await user.click(save)

      expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar")
      expect(field.value).toBe("New Name")
      expect(toastMock.success).not.toHaveBeenCalled()
    })

    it("follows a change made on another device, but not over what is being typed", async () => {
      const user = userEvent.setup()
      const { streamDelivers } = renderPage()
      const { field } = await openNameDialog(user)

      streamDelivers({ displayName: "From My Tablet" })
      expect(field.value).toBe("From My Tablet")

      await user.clear(field)
      await user.type(field, "Typing")
      streamDelivers({ displayName: "Tablet Again" })
      expect(field.value).toBe("Typing")
    })
  })

  describe("preferred side", () => {
    it("shows the pick at once and saves only that", async () => {
      let finish = () => {}
      saveUserProfileMock.mockImplementationOnce(
        () => new Promise<void>((resolve) => (finish = resolve)),
      )
      const user = userEvent.setup()
      const { streamDelivers } = renderPage()
      await user.click(side("Drive (derecha)"))

      expect(side("Drive (derecha)")).toBeChecked()
      expect(side("Cualquiera")).not.toBeChecked()
      expect(saveUserProfileMock).toHaveBeenCalledTimes(1)
      expect(saveUserProfileMock).toHaveBeenCalledWith({
        uid: "owner-1",
        preferredSide: "drive",
      })
      // displayName unchanged → updateProfile should NOT have been called.
      expect(updateProfileMock).not.toHaveBeenCalled()

      streamDelivers({ preferredSide: "drive" })
      finish()
      await waitFor(() => expect(toastMock.success).toHaveBeenCalled())
      expect(side("Drive (derecha)")).toBeChecked()
    })

    it("goes back to the saved one when it can't be saved", async () => {
      vi.spyOn(console, "error").mockImplementationOnce(() => undefined)
      saveUserProfileMock.mockRejectedValueOnce(new Error("offline"))
      const user = userEvent.setup()
      renderPage()
      await user.click(side("Revés (izquierda)"))

      await waitFor(() => expect(toastMock.error).toHaveBeenCalled())
      expect(toastMock.error.mock.calls[0][0]).toBe("No se pudo guardar")
      expect(side("Cualquiera")).toBeChecked()
      expect(side("Revés (izquierda)")).not.toBeChecked()
    })

    it("two quick picks: the first one's answer doesn't undo the second", async () => {
      const answers: (() => void)[] = []
      saveUserProfileMock
        .mockImplementationOnce(() => new Promise<void>((resolve) => answers.push(resolve)))
        .mockImplementationOnce(() => new Promise<void>((resolve) => answers.push(resolve)))
      const user = userEvent.setup()
      renderPage()
      await user.click(side("Revés (izquierda)"))
      await user.click(side("Drive (derecha)"))
      await act(async () => answers[0]())

      expect(side("Drive (derecha)")).toBeChecked()
      expect(toastMock.success).not.toHaveBeenCalled()
    })

    it("shows a change made on another device", () => {
      const { streamDelivers } = renderPage()
      streamDelivers({ preferredSide: "reves" })
      expect(side("Revés (izquierda)")).toBeChecked()
    })
  })

  it("the shooting stars switch is remembered on this device", async () => {
    const user = userEvent.setup()
    renderPage()
    const stars = screen.getByRole("switch", { name: "Estrellas fugaces" })
    expect(stars).not.toBeChecked()
    await user.click(stars)
    expect(stars).toBeChecked()
    expect(window.localStorage.getItem("pg.shooting-stars-enabled")).toBe("1")
    await user.click(stars)
    expect(stars).not.toBeChecked()
  })

  it("signs out to the login page", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }))
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/login", { replace: true }))
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  describe("account deletion", () => {
    async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole("button", { name: /^Eliminar cuenta/ }))
      return {
        confirmButton: await screen.findByRole("button", { name: "Eliminar definitivamente" }),
        confirmInput: screen.getByPlaceholderText("owner@example.com"),
      }
    }

    it("is gated on typing the email exactly", async () => {
      const user = userEvent.setup()
      renderPage()
      const { confirmButton, confirmInput } = await openDeleteDialog(user)
      expect(confirmButton).toBeDisabled()

      // Wrong email → still disabled.
      await user.type(confirmInput, "wrong@email.test")
      expect(confirmButton).toBeDisabled()

      // Right email → enabled.
      await user.clear(confirmInput)
      await user.type(confirmInput, "owner@example.com")
      expect(confirmButton).toBeEnabled()

      // Click confirm. Order matters: doc delete first, then auth delete.
      await user.click(confirmButton)

      await waitFor(() => expect(deleteUserAuthMock).toHaveBeenCalledTimes(1))
      expect(deleteUserProfileMock).toHaveBeenCalledTimes(1)
      expect(deleteUserProfileMock.mock.invocationCallOrder[0]).toBeLessThan(
        deleteUserAuthMock.mock.invocationCallOrder[0],
      )
      // After successful delete, we sign out + navigate to /login.
      await waitFor(() => expect(mockSignOut).toHaveBeenCalled())
      expect(mockNavigate).toHaveBeenCalledWith("/login", { replace: true })
    })

    it("forgets the typed email when it is cancelled", async () => {
      const user = userEvent.setup()
      renderPage()
      const first = await openDeleteDialog(user)
      await user.type(first.confirmInput, "owner@example.com")
      await user.click(screen.getByRole("button", { name: "Cancelar" }))
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

      const again = await openDeleteDialog(user)
      expect(again.confirmInput).toHaveValue("")
      expect(again.confirmButton).toBeDisabled()
      expect(deleteUserProfileMock).not.toHaveBeenCalled()
    })

    it("with a stale sign-in, nothing is deleted and the user re-authenticates", async () => {
      mockUser.metadata.lastSignInTime = new Date(Date.now() - 60 * 60 * 1000).toUTCString()
      const user = userEvent.setup()
      renderPage()
      const { confirmButton, confirmInput } = await openDeleteDialog(user)
      await user.type(confirmInput, "owner@example.com")
      await user.click(confirmButton)

      await waitFor(() => expect(mockSignOut).toHaveBeenCalled())
      expect(deleteUserProfileMock).not.toHaveBeenCalled()
      expect(deleteUserAuthMock).not.toHaveBeenCalled()
      expect(mockNavigate).toHaveBeenCalledWith("/login", { replace: true })
      expect(toastMock.info).toHaveBeenCalledTimes(1)
    })

    it("when Firebase asks for a recent sign-in, the user re-authenticates too", async () => {
      deleteUserAuthMock.mockRejectedValueOnce(
        new FirebaseError("auth/requires-recent-login", "stale"),
      )
      const user = userEvent.setup()
      renderPage()
      const { confirmButton, confirmInput } = await openDeleteDialog(user)
      await user.type(confirmInput, "owner@example.com")
      await user.click(confirmButton)

      await waitFor(() => expect(mockSignOut).toHaveBeenCalled())
      expect(mockNavigate).toHaveBeenCalledWith("/login", { replace: true })
      expect(toastMock.info).toHaveBeenCalledTimes(1)
      expect(toastMock.error).not.toHaveBeenCalled()
    })

    it("any other failure keeps the user signed in and says what happened", async () => {
      vi.spyOn(console, "error").mockImplementationOnce(() => undefined)
      deleteUserProfileMock.mockRejectedValueOnce(new Error("permission-denied"))
      const user = userEvent.setup()
      renderPage()
      const { confirmButton, confirmInput } = await openDeleteDialog(user)
      await user.type(confirmInput, "owner@example.com")
      await user.click(confirmButton)

      await waitFor(() =>
        expect(toastMock.error).toHaveBeenCalledWith(
          "No se pudo eliminar la cuenta: permission-denied",
        ),
      )
      expect(deleteUserAuthMock).not.toHaveBeenCalled()
      expect(mockSignOut).not.toHaveBeenCalled()
    })
  })
})
