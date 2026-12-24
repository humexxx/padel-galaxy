// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { RouteError } from "@/components/route-error"

const reloadOnce = vi.hoisted(() => vi.fn())

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => ({ user: null }) }))
vi.mock("@/lib/reload-once", async (original) => ({
  ...(await original<typeof import("@/lib/reload-once")>()),
  reloadOnceForStaleChunk: reloadOnce,
}))

const MISSING_CHUNK = new TypeError("Failed to fetch dynamically imported module: /assets/x.js")

function breakWith(error: Error) {
  function Broken(): never {
    throw error
  }
  const router = createMemoryRouter([
    { path: "/", element: <Broken />, errorElement: <RouteError /> },
  ])
  render(<RouterProvider router={router} />)
}

function connected(online: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online)
}

const logged = () =>
  vi.mocked(console.error).mock.calls.filter(([message]) => message === "Route error:")

beforeEach(() => {
  reloadOnce.mockReset().mockReturnValue(false)
  vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("RouteError", () => {
  it("offers a reload and a way home when a page breaks", () => {
    breakWith(new Error("boom"))
    expect(screen.getByRole("heading", { name: "Algo salió mal" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Recargar" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ir a Pozos" })).toHaveAttribute("href", "/pozos")
    expect(reloadOnce).not.toHaveBeenCalled()
    expect(logged()).toHaveLength(1)
  })

  it("reloads by itself for a chunk that no longer exists, without calling it an error", () => {
    reloadOnce.mockReturnValue(true)
    breakWith(MISSING_CHUNK)
    expect(reloadOnce).toHaveBeenCalledTimes(1)
    expect(logged()).toHaveLength(0)
  })

  it("explains it when that reload wasn't enough", () => {
    connected(true)
    breakWith(MISSING_CHUNK)
    expect(
      screen.getByRole("heading", { name: "Hay una versión nueva de la app" }),
    ).toBeInTheDocument()
    expect(logged()).toHaveLength(1)
  })

  it("blames the signal, not the version, when there is none", () => {
    connected(false)
    breakWith(MISSING_CHUNK)
    expect(screen.getByRole("heading", { name: "Sin conexión" })).toBeInTheDocument()
  })
})
