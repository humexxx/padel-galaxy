// @vitest-environment jsdom
import * as React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"

import { useKeptFocus } from "@/hooks/use-kept-focus"

function Page() {
  useKeptFocus()
  const [filtered, setFiltered] = React.useState(true)
  return (
    <main id="contenido" tabIndex={-1}>
      {filtered && <button onClick={() => setFiltered(false)}>Borrar filtros</button>}
    </main>
  )
}

it("gives the focus to the content when the button that had it goes away", async () => {
  render(<Page />)
  await userEvent.click(screen.getByRole("button", { name: "Borrar filtros" }))
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus())
})
