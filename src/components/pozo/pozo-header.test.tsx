// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { expect, it, vi } from "vitest"

import { DEFAULT_CONFIG, createPozo } from "@/lib/pozo/factory"

vi.mock("@/hooks/use-groups", () => ({ useGroups: () => ({ groups: [], hydrated: true }) }))
vi.mock("@/hooks/use-can-delete-pozo", () => ({ useCanDeletePozo: () => () => false }))
vi.mock("@/components/pozo/delete-pozo-dialog", () => ({ DeletePozoDialog: () => null }))
vi.mock("@/components/shell/account-menu", () => ({ AccountMenu: () => null }))

import { PozoHeader } from "./pozo-header"

it("searches the history from a pozo", async () => {
  const user = userEvent.setup()
  const pozo = createPozo({
    name: "Pozo del martes",
    ownerId: "owner-1",
    players: Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `P${i}` })),
    config: DEFAULT_CONFIG,
  })
  const router = createMemoryRouter(
    [
      { path: "/pozos/:id", element: <PozoHeader pozo={pozo} subtitle="8 jugadores" /> },
      { path: "/historial", element: <p>Historial</p> },
    ],
    { initialEntries: ["/pozos/1"] },
  )
  render(<RouterProvider router={router} />)
  const search = screen.getByRole("searchbox", { name: "Buscar por pozo, grupo o jugador" })
  await user.type(search, "  {Enter}")
  expect(router.state.location.pathname).toBe("/pozos/1")
  await user.type(search, "Flor Díaz{Enter}")
  expect(router.state.location.pathname).toBe("/historial")
  expect(new URLSearchParams(router.state.location.search).get("q")).toBe("Flor Díaz")
})
