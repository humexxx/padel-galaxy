// @vitest-environment jsdom
import * as React from "react"
import { createPortal } from "react-dom"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/components/shell/account-menu", () => ({
  AccountMenu: () => (
    <>
      <button>Cuenta</button>
      {createPortal(<p>Hola, Ana</p>, document.body)}
    </>
  ),
}))

import { PageHeader } from "./page-header"

const originalMatchMedia = window.matchMedia
const wideScreen = (() => ({
  matches: false,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})) as unknown as typeof window.matchMedia

beforeEach(() => {
  window.matchMedia = ((query: string) => ({
    matches: query === "(max-width: 39.99rem)",
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  window.matchMedia = originalMatchMedia
  window.history.replaceState(null, "")
  delete document.documentElement.dataset.keyboard
})

/** The list the user came from, the pozo they are in, and the app's home. */
function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/historial", "/pozos/1"]} initialIndex={1}>
      <Routes>
        <Route path="/historial" element={<p>historial</p>} />
        <Route path="/pozos" element={<p>pozos</p>} />
        <Route path="/pozos/1" element={<PageHeader title="Pozo del martes" back="/pozos" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe("PageHeader", () => {
  it("goes back to where the user came from", () => {
    window.history.replaceState({ idx: 1 }, "")
    renderDetail()
    fireEvent.click(screen.getByRole("link", { name: "Volver" }))
    expect(screen.getByText("historial")).toBeTruthy()
  })

  it("goes to its parent page when the app was opened right there", () => {
    window.history.replaceState({ idx: 0 }, "")
    renderDetail()
    fireEvent.click(screen.getByRole("link", { name: "Volver" }))
    expect(screen.getByText("pozos")).toBeTruthy()
  })

  it("names the browser tab while it is on screen", () => {
    const { unmount } = renderDetail()
    expect(document.title).toBe("Pozo del martes · Padel Galaxy")
    unmount()
    expect(document.title).toBe("Padel Galaxy")
  })

  it("searches as one types; ✕ clears and keeps the keyboard, Enter puts it away", () => {
    function Page() {
      const [value, onChange] = React.useState("")
      return (
        <>
          <PageHeader title="Jugadores" search={{ value, onChange, placeholder: "Buscar jugadores" }} />
          <output>{value}</output>
        </>
      )
    }
    render(<Page />, { wrapper: MemoryRouter })
    const input = screen.getByRole<HTMLInputElement>("searchbox", { name: "Buscar jugadores" })
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Jugadores")

    input.focus()
    fireEvent.change(input, { target: { value: "caro" } })
    expect(screen.getByRole("status").textContent).toBe("caro")

    fireEvent.click(screen.getByRole("button", { name: "Borrar búsqueda" }))
    expect(screen.getByRole("status").textContent).toBe("")
    expect(document.activeElement).toBe(input)

    // With no keyboard on the screen there's nothing to put away.
    fireEvent.keyDown(input, { key: "Enter" })
    expect(document.activeElement).toBe(input)

    document.documentElement.dataset.keyboard = "open"
    fireEvent.keyDown(input, { key: "Enter" })
    expect(document.activeElement).not.toBe(input)
  })

  it("focuses the search from its bar, but not from its buttons or the account card", () => {
    const search = { value: "", onChange: () => undefined, placeholder: "Buscar" }
    render(<PageHeader title="Clases" search={search} actions={<button>Calendario</button>} />, {
      wrapper: MemoryRouter,
    })
    const input = screen.getByRole("searchbox")
    for (const other of [
      screen.getByRole("button", { name: "Calendario" }),
      screen.getByRole("button", { name: "Cuenta" }),
      screen.getByText("Hola, Ana"),
    ]) {
      fireEvent.click(other)
      expect(input).not.toHaveFocus()
    }
    fireEvent.click(input.parentElement!)
    expect(input).toHaveFocus()
  })

  it("has the account last, after the page's actions", () => {
    const search = { value: "", onChange: () => undefined, placeholder: "Buscar" }
    render(<PageHeader title="Clases" search={search} actions={<button>Calendario</button>} />, {
      wrapper: MemoryRouter,
    })
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Calendario", "Cuenta"])
  })

  it("gives the whole bar to the search while it is in use, with an arrow to leave", () => {
    function Page() {
      const [value, onChange] = React.useState("")
      return (
        <PageHeader
          title="Clases"
          search={{ value, onChange, placeholder: "Buscar" }}
          actions={<button>Calendario</button>}
        />
      )
    }
    render(<Page />, { wrapper: MemoryRouter })
    const input = screen.getByRole<HTMLInputElement>("searchbox")
    const others = () => screen.queryAllByRole("button", { name: /Calendario|Cuenta/ }).length
    expect(others()).toBe(2)

    act(() => input.focus())
    expect(others()).toBe(0)
    fireEvent.change(input, { target: { value: "caro" } })
    act(() => input.blur())
    expect(others()).toBe(0)

    fireEvent.click(screen.getByRole("button", { name: "Salir de la búsqueda" }))
    expect(input.value).toBe("")
    expect(input).not.toHaveFocus()
    expect(others()).toBe(2)
    expect(screen.queryByRole("button", { name: "Salir de la búsqueda" })).toBeNull()
  })

  it("keeps the normal bar on phones when the search is only for wider screens", () => {
    const search = { value: "", onChange: () => undefined, placeholder: "Buscar", wideOnly: true }
    const { unmount } = render(<PageHeader title="Pozos" search={search} />, { wrapper: MemoryRouter })
    expect(screen.queryByRole("searchbox")).toBeNull()
    unmount()
    window.matchMedia = wideScreen
    render(<PageHeader title="Pozos" search={search} />, { wrapper: MemoryRouter })
    expect(screen.getByRole("searchbox")).toBeInTheDocument()
  })

  it("hands over what was typed on Enter", () => {
    const onSubmit = vi.fn()
    const search = { value: "caro", onChange: () => undefined, placeholder: "Buscar", onSubmit }
    render(<PageHeader title="Pozo" search={search} />, { wrapper: MemoryRouter })
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Enter" })
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith("caro")
  })

  it("still names the page when its title is not shown", () => {
    render(<PageHeader title="Caro Sosa" titleHidden />, { wrapper: MemoryRouter })
    expect(screen.getByRole("heading", { level: 1, name: "Caro Sosa" })).toBeInTheDocument()
    expect(document.title).toBe("Caro Sosa · Padel Galaxy")
  })

  it("leaves the search mode when the phone is turned with the field in use", () => {
    const phone = window.matchMedia
    const page = () => (
      <PageHeader
        title="Clases"
        search={{ value: "", onChange: () => undefined, placeholder: "Buscar" }}
      />
    )
    const { rerender } = render(page(), { wrapper: MemoryRouter })
    act(() => screen.getByRole("searchbox").focus())
    expect(screen.queryByRole("button", { name: "Cuenta" })).toBeNull()

    window.matchMedia = wideScreen
    rerender(page())
    window.matchMedia = phone
    rerender(page())
    expect(screen.queryByRole("button", { name: "Salir de la búsqueda" })).toBeNull()
    expect(screen.getByRole("button", { name: "Cuenta" })).toBeInTheDocument()
  })

  // The player's page lays its own title over that row.
  it("is a single row on a wide screen, also with its title hidden", () => {
    window.matchMedia = wideScreen
    const { container } = render(
      <PageHeader title="Caro Sosa" titleHidden back="/jugadores" actions={<button>Más</button>} />,
      { wrapper: MemoryRouter },
    )
    expect(container.children).toHaveLength(1)
    const row = container.firstElementChild
    expect(row).toContainElement(screen.getByRole("link", { name: "Volver" }))
    expect(row).toContainElement(screen.getByRole("heading", { level: 1, name: "Caro Sosa" }))
    expect(row).toContainElement(screen.getByRole("button", { name: "Más" }))
  })
})
