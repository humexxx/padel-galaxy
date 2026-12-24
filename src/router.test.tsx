// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react"
import { RouterProvider } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { router } from "@/router"

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }))
const shell = vi.hoisted(() => ({ mounts: 0 }))

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => auth.current }))
vi.mock("@/routes/app-layout", async () => {
  const { useEffect } = await import("react")
  const { Outlet } = await import("react-router")
  return {
    AppLayout: () => {
      useEffect(() => {
        shell.mounts++
      }, [])
      return <Outlet />
    },
  }
})
vi.mock("@/routes/landing", () => ({ LandingPage: () => "the page" }))
vi.mock("@/routes/login", () => ({ LoginPage: () => "the login" }))
vi.mock("@/routes/pozos", () => ({ PozosPage: () => "the page" }))
vi.mock("@/routes/pozo-nuevo", () => ({ NuevoPozoPage: () => "the page" }))
vi.mock("@/routes/pozo-detail", () => ({ PozoDetailPage: () => "the page" }))
vi.mock("@/routes/historial", () => ({ HistorialPage: () => "the page" }))
vi.mock("@/routes/jugadores", () => ({ JugadoresPage: () => "the page" }))
vi.mock("@/routes/jugador-detalle", () => ({ JugadorDetallePage: () => "the page" }))
vi.mock("@/routes/grupo-detalle", () => ({ GrupoDetallePage: () => "the page" }))
vi.mock("@/routes/settings", () => ({ SettingsPage: () => "the page" }))
vi.mock("@/routes/clases", () => ({ ClasesPage: () => "the page" }))
vi.mock("@/routes/admin", () => ({ AdminPage: () => "the page" }))

type Role = "player" | "admin" | "superadmin"

const ROLES: Role[] = ["player", "admin", "superadmin"]

/** Each page, with the first role that may open it. */
const PAGES: [path: string, role: Role][] = [
  ["/pozos", "player"],
  ["/pozos/p1", "player"],
  ["/pozos/grupos/g1", "player"],
  ["/grupos/g1", "player"],
  ["/jugadores/j1", "player"],
  ["/historial", "player"],
  ["/settings", "player"],
  ["/pozos/nuevo", "admin"],
  ["/clases", "admin"],
  ["/jugadores", "admin"],
  ["/admin", "superadmin"],
]

function signIn(role: Role | null, extra: Record<string, unknown> = {}) {
  auth.current = {
    user: role && { uid: "me" },
    loading: false,
    roleLoading: false,
    isAdmin: role === "admin" || role === "superadmin",
    isSuperAdmin: role === "superadmin",
    ...extra,
  }
}

async function open(path: string) {
  await act(() => router.navigate(path))
  render(<RouterProvider router={router} />)
}

beforeEach(() => {
  window.history.replaceState(null, "", "/")
})

describe("router", () => {
  const cases = PAGES.flatMap(([path, needed]) =>
    ROLES.map((role) => ({ path, role, allowed: ROLES.indexOf(role) >= ROLES.indexOf(needed) })),
  )

  it.each(cases)("$path as $role: $allowed", async ({ path, role, allowed }) => {
    signIn(role)
    await open(path)
    if (allowed) {
      expect(await screen.findByText("the page")).toBeInTheDocument()
    } else {
      expect(screen.getByRole("heading", { name: "Acceso restringido" })).toBeInTheDocument()
      expect(screen.queryByText("the page")).not.toBeInTheDocument()
    }
    expect(router.state.location.pathname).toBe(path)
  })

  it("says nothing about permissions until the role is known", async () => {
    signIn("player", { roleLoading: true })
    await open("/admin")
    expect(screen.getByRole("status")).toHaveTextContent("Cargando")
    expect(screen.queryByText("Acceso restringido")).not.toBeInTheDocument()
  })

  it("sends a signed-out visitor to the login, and remembers where they were going", async () => {
    signIn(null)
    await open("/clases?semana=2")
    expect(await screen.findByText("the login")).toBeInTheDocument()
    expect(router.state.location.search).toBe("?next=%2Fclases%3Fsemana%3D2")
  })

  it.each([
    ["/", "/pozos"],
    ["/login", "/pozos"],
    ["/login?next=%2Fhistorial", "/historial"],
    ["/login?next=https%3A%2F%2Fevil.example", "/pozos"],
  ])("takes a signed-in user from %s to %s", async (from, to) => {
    signIn("player")
    await open(from)
    expect(await screen.findByText("the page")).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(to)
  })

  it("keeps the shell while going between pages behind different guards", async () => {
    signIn("superadmin")
    await open("/historial")
    const before = shell.mounts
    for (const path of ["/clases", "/admin", "/pozos"]) await act(() => router.navigate(path))
    expect(await screen.findByText("the page")).toBeInTheDocument()
    expect(shell.mounts).toBe(before)
  })
})
