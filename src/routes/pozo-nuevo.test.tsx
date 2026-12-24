// @vitest-environment jsdom
import * as React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, Link, RouterProvider } from "react-router"
import { expect, it, vi } from "vitest"

import { NuevoPozoPage } from "./pozo-nuevo"

vi.mock("@/components/pozo/pozo-form", () => ({
  PozoForm: function PozoForm() {
    const [name, setName] = React.useState("")
    return <input aria-label="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
  },
}))

it("starts over when another pozo is asked for from the same page", async () => {
  const user = userEvent.setup()
  const element = (
    <>
      <Link to="/pozos/nuevo">Nuevo pozo</Link>
      <NuevoPozoPage />
    </>
  )
  const router = createMemoryRouter([{ path: "/pozos/nuevo", element }], {
    initialEntries: ["/pozos/nuevo"],
  })
  render(<RouterProvider router={router} />)
  await user.type(screen.getByLabelText("Nombre"), "Pozo del finde")
  await user.click(screen.getByRole("link", { name: "Nuevo pozo" }))
  expect(screen.getByLabelText("Nombre")).toHaveValue("")
})
