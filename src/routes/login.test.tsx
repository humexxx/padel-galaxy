// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FirebaseError } from "firebase/app"
import { createMemoryRouter, RouterProvider } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth, settings, toast, SignupsDisabledError } = vi.hoisted(() => ({
  auth: { signInWithEmail: vi.fn(), signUpWithEmail: vi.fn(), signInWithGoogle: vi.fn() },
  settings: { signupsEnabled: true },
  toast: { success: vi.fn(), error: vi.fn() },
  SignupsDisabledError: class extends Error {},
}))

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => auth, SignupsDisabledError }))
vi.mock("@/hooks/use-settings", () => ({ useAppSettings: () => ({ settings, hydrated: true }) }))
vi.mock("sonner", () => ({ toast }))

import { LoginPage } from "./login"

function open(url = "/login") {
  const router = createMemoryRouter(
    [
      { path: "/login", element: <LoginPage /> },
      { path: "*", element: <p>Otra página</p> },
    ],
    { initialEntries: [url] },
  )
  render(<RouterProvider router={router} />)
  return {
    router,
    user: userEvent.setup(),
    url: () => router.state.location.pathname + router.state.location.search,
  }
}

const email = () => screen.getByLabelText("Email")
const password = () => screen.getByLabelText("Contraseña", { selector: "input" })
const button = (name: string) => screen.getByRole("button", { name })
const failure = (code: string) => new FirebaseError(code, `Firebase: Error (${code}).`)

beforeEach(() => {
  vi.resetAllMocks()
  settings.signupsEnabled = true
})

it("takes the focus itself, and not its first field", async () => {
  const { user } = open()
  const page = screen.getByRole("main", { name: "Ingresá a tu cuenta" })
  expect(page).toHaveFocus()
  await user.click(button("Crear cuenta"))
  expect(page).toHaveAccessibleName("Creá tu cuenta")
  expect(page).not.toHaveFocus()
})

describe("signing in", () => {
  it("goes to the pozos", async () => {
    const { user, url } = open()
    await user.type(email(), "caro@club.com")
    await user.type(password(), "secreta")
    await user.click(button("Ingresar"))
    expect(auth.signInWithEmail).toHaveBeenCalledWith("caro@club.com", "secreta")
    expect(url()).toBe("/pozos")
  })

  it("goes back to the page that asked for it", async () => {
    const { user, url } = open("/login?next=%2Fpozos%2Fabc%3Fronda%3D2")
    await user.click(button("Continuar con Google"))
    expect(auth.signInWithGoogle).toHaveBeenCalledOnce()
    expect(url()).toBe("/pozos/abc?ronda=2")
  })

  it("doesn't follow a `next` that leaves the app", async () => {
    const { user, url } = open("/login?next=%2F%2Fmalo.com")
    await user.click(button("Continuar con Google"))
    expect(url()).toBe("/pozos")
  })

  it("moves with Enter from an email to the empty password, and then sends", async () => {
    const { user } = open()
    await user.type(email(), "caro@club.com{Enter}")
    expect(password()).toHaveFocus()
    expect(auth.signInWithEmail).not.toHaveBeenCalled()
    await user.keyboard("secreta{Enter}")
    expect(auth.signInWithEmail).toHaveBeenCalledOnce()
  })

  it("says it is working, and takes no more taps meanwhile", async () => {
    auth.signInWithEmail.mockReturnValue(new Promise(() => {}))
    const { user } = open()
    await user.type(email(), "caro@club.com")
    await user.type(password(), "secreta{Enter}{Enter}")
    expect(button("Ingresando…")).toBeDisabled()
    expect(button("Continuar con Google")).toBeDisabled()
    expect(button("Crear cuenta")).toBeDisabled()
    expect(auth.signInWithEmail).toHaveBeenCalledOnce()
  })
})

describe("what went wrong", () => {
  it("is told in each field before asking the server", async () => {
    const { user } = open()
    await user.click(button("Ingresar"))
    expect(email()).toHaveAccessibleDescription("Escribí tu email")
    expect(password()).toHaveAccessibleDescription("Escribí tu contraseña")
    expect(email()).toHaveFocus()

    await user.type(email(), "caro@club")
    await user.type(password(), "corta")
    await user.click(button("Ingresar"))
    expect(email()).toHaveAccessibleDescription("Ese email no es válido")
    expect(password()).toHaveAccessibleDescription("Usá al menos 6 caracteres")
    expect(auth.signInWithEmail).not.toHaveBeenCalled()
  })

  it("goes to the field it is about, and away with the next key", async () => {
    auth.signInWithEmail.mockRejectedValue(failure("auth/invalid-credential"))
    const { user, url } = open()
    await user.type(email(), "caro@club.com")
    await user.type(password(), "secreta{Enter}")
    await waitFor(() =>
      expect(password()).toHaveAccessibleDescription("Email o contraseña incorrectos"),
    )
    expect(password()).toBeInvalid()
    expect(password()).toHaveFocus()
    expect(url()).toBe("/login")

    await user.keyboard("1")
    expect(password()).toBeValid()
  })

  it.each([
    ["auth/network-request-failed", "Sin conexión. Intentá de nuevo."],
    ["auth/popup-closed-by-user", "Cancelaste el ingreso con Google"],
    ["auth/user-disabled", "Esa cuenta está deshabilitada"],
  ])("is over the button when no field fits: %s", async (code, message) => {
    auth.signInWithGoogle.mockRejectedValue(failure(code))
    const { user } = open()
    await user.click(button("Continuar con Google"))
    expect(await screen.findByRole("alert")).toHaveTextContent(message)
  })

  it("never shows Firebase's own words", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    auth.signInWithEmail.mockRejectedValue(failure("auth/internal-error"))
    const { user } = open()
    await user.type(email(), "caro@club.com")
    await user.type(password(), "secreta{Enter}")
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^No se pudo iniciar sesión\. Intentá de nuevo\.$/,
    )
    expect(log).toHaveBeenCalled()
  })
})

describe("creating an account", () => {
  it("keeps what was typed, and `next`, when changing one's mind", async () => {
    const { user, url } = open("/login?next=%2Fhistorial")
    await user.type(email(), "caro@club.com")
    await user.type(password(), "secreta")
    await user.click(button("Crear cuenta"))
    expect(screen.getByRole("heading", { name: "Creá tu cuenta" })).toBeVisible()
    expect(url()).toBe("/login?next=%2Fhistorial&mode=signup")
    expect(email()).toHaveValue("caro@club.com")
    expect(password()).toHaveValue("secreta")
    expect(password()).toHaveAttribute("autocomplete", "new-password")
    expect(email()).toHaveAttribute("autocomplete", "username")

    await user.click(button("Ya tengo cuenta"))
    expect(screen.getByRole("heading", { name: "Ingresá a tu cuenta" })).toBeVisible()
    expect(password()).toHaveValue("secreta")
    expect(password()).toHaveAttribute("autocomplete", "current-password")

    await user.click(button("Crear cuenta"))
    await user.click(button("Crear cuenta"))
    expect(auth.signUpWithEmail).toHaveBeenCalledWith("caro@club.com", "secreta")
    expect(auth.signInWithEmail).not.toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith("Cuenta creada")
    expect(url()).toBe("/historial")
  })

  it("isn't offered while sign-ups are closed", () => {
    settings.signupsEnabled = false
    open("/login?mode=signup")
    expect(screen.getByRole("heading", { name: "Ingresá a tu cuenta" })).toBeVisible()
    expect(screen.getByText(/^El registro está cerrado/)).toBeVisible()
    expect(screen.queryByRole("button", { name: "Crear cuenta" })).toBeNull()
  })

  it("explains itself after turning away an account that got in for a moment", async () => {
    settings.signupsEnabled = false
    let turnAway!: (reason: Error) => void
    auth.signInWithGoogle.mockReturnValue(new Promise((_, reject) => (turnAway = reject)))
    const { user, router } = open()
    await user.click(button("Continuar con Google"))
    await act(() => router.navigate("/pozos"))
    await act(() => router.navigate("/login"))
    await act(async () => turnAway(new SignupsDisabledError()))
    expect(toast.error).toHaveBeenCalledWith(
      "El registro está cerrado y esa cuenta de Google no tiene invitación",
    )
    expect(button("Continuar con Google")).toBeEnabled()
  })
})
