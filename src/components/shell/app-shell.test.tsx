// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter, Route, Routes, useNavigate } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AddIcon, HistoryIcon, TrophyIcon } from "@/components/icons"

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => ({ isAdmin: true }) }))
vi.mock("@/hooks/use-nav-items", () => ({
  useNavItems: () => [
    { label: "Pozos", to: "/pozos", icon: TrophyIcon, active: true, current: true, count: 2 },
    { label: "Historial", to: "/historial", icon: HistoryIcon, active: false, current: false },
  ],
}))
vi.mock("@/components/shell/account-menu", () => ({ AccountMenu: () => <button>Cuenta</button> }))
vi.mock("@/components/stars-background", () => ({ ShootingStars: () => null }))

import { ActionBar } from "./action-bar"
import { AppShell } from "./app-shell"
import { Fab } from "./fab"
import { PageHeader } from "./page-header"

const originalMatchMedia = window.matchMedia

function mockScreen(phone: boolean, width = 1024) {
  window.matchMedia = ((query: string) => ({
    matches: phone
      ? query === "(max-width: 39.99rem)"
      : query === "(min-width: 80rem)" && width >= 1280,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
}

function List() {
  const navigate = useNavigate()
  return (
    <>
      <PageHeader title="Pozos" back="/pozos" />
      <button onClick={() => navigate("/pozos/1")}>abrir</button>
      <button onClick={() => navigate("/historial", { state: { from: "/pozos" } })}>tabla</button>
      <Fab icon={AddIcon} label="Nuevo pozo" to="/pozos/nuevo" />
    </>
  )
}

function Detail() {
  return (
    <>
      <PageHeader title="Pozo del martes" back="/pozos" />
      <p>partidos</p>
      <ActionBar>
        <button>Siguiente ronda</button>
      </ActionBar>
    </>
  )
}

function renderAt(path: string) {
  return render(pageAt(path))
}

function pageAt(path: string) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <AppShell>
        <Routes>
          <Route path="/pozos" element={<List />} />
          <Route path="/pozos/:id" element={<Detail />} />
          <Route path="/historial" element={<PageHeader title="Historial" back="/pozos" />} />
          <Route
            path="/campo"
            element={
              <>
                <PageHeader title="Campo" />
                <input autoFocus aria-label="Nombre" />
              </>
            }
          />
        </Routes>
      </AppShell>
    </MemoryRouter>
  )
}

/** Every element from `el` up to the shell. */
function chain(el: Element): Element[] {
  const out: Element[] = []
  for (let e: Element | null = el; e; e = e.parentElement) {
    out.push(e)
    if (e instanceof HTMLElement && e.dataset.slot === "app-shell") break
  }
  return out
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  window.localStorage.clear()
})

describe("AppShell on a phone", () => {
  beforeEach(() => mockScreen(true))

  // The bars used to be `fixed` and ended up in the middle of the screen
  // when iOS moved the viewport they were measured from.
  it("keeps the bottom bars as rows after the content, out of what scrolls", () => {
    renderAt("/pozos/1")
    const main = screen.getByRole("main")
    const button = screen.getByRole("button", { name: "Siguiente ronda" })
    expect(main).toHaveTextContent("partidos")
    expect(main).not.toContainElement(button)
    expect(main.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    for (const el of chain(button)) expect(el.className).not.toMatch(/\b(fixed|sticky|absolute)\b/)
  })

  it("keeps the navigation bar as the last row", () => {
    renderAt("/pozos")
    const nav = document.querySelector('[data-slot="navigation-bar"]')!
    expect(nav.parentElement).toBe(document.querySelector('[data-slot="app-shell"]'))
    expect(nav.nextElementSibling).toBeNull()
    for (const el of chain(nav)) expect(el.className).not.toMatch(/\b(fixed|sticky|absolute)\b/)
  })

  it("says what the count on a destination is", () => {
    renderAt("/pozos")
    const bar = document.querySelector<HTMLElement>('[data-slot="navigation-bar"]')!
    expect(within(bar).getByRole("link", { name: /^Pozos\s?, 2 sin terminar$/ })).toBeVisible()
    expect(within(bar).getByRole("link", { name: "Historial" })).toBeVisible()
  })

  it("puts the page's title in the app bar", () => {
    renderAt("/pozos/1")
    const heading = screen.getByRole("heading", { level: 1, name: "Pozo del martes" })
    expect(screen.getByRole("main")).not.toContainElement(heading)
    expect(document.title).toBe("Pozo del martes · Padel Galaxy")
  })

  it("shows the navigation on its destinations and the back arrow on the rest", () => {
    renderAt("/pozos")
    const bar = () => document.querySelector('[data-slot="navigation-bar"]')
    expect(bar()).not.toBeNull()
    expect(screen.queryByRole("link", { name: "Volver" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "abrir" }))
    expect(bar()).toBeNull()
    expect(screen.getByRole("link", { name: "Volver" })).toBeInTheDocument()
  })

  it("shows the back arrow on a destination that was opened from another page", () => {
    renderAt("/pozos")
    fireEvent.click(screen.getByRole("button", { name: "tabla" }))
    expect(screen.getByRole("link", { name: "Volver" })).toBeInTheDocument()
    expect(document.querySelector('[data-slot="navigation-bar"]')).toBeNull()
  })

  it("scrolls up, instead of navigating, when the open destination is tapped again", () => {
    renderAt("/pozos")
    const main = screen.getByRole("main")
    main.scrollTo = vi.fn() as unknown as typeof main.scrollTo
    const bar = document.querySelector<HTMLElement>('[data-slot="navigation-bar"]')!
    fireEvent.click(within(bar).getByRole("link", { name: /Pozos/ }))
    expect(main.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" })
  })

  it("jumps up, without gliding, for who asked for less motion", () => {
    const phone = window.matchMedia
    window.matchMedia = ((query: string) =>
      query.includes("reduced-motion") ? { matches: true } : phone(query)) as typeof phone
    renderAt("/pozos")
    const main = screen.getByRole("main")
    main.scrollTo = vi.fn() as unknown as typeof main.scrollTo
    const bar = document.querySelector<HTMLElement>('[data-slot="navigation-bar"]')!
    fireEvent.click(within(bar).getByRole("link", { name: /Pozos/ }))
    expect(main.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" })
  })

  it("tints the strip with the clock along with the app bar", () => {
    const meta = document.createElement("meta")
    meta.name = "theme-color"
    meta.content = "#f0f4f9"
    document.head.append(meta)
    const { unmount } = renderAt("/pozos")
    const main = screen.getByRole("main")
    main.scrollTop = 200
    fireEvent.scroll(main)
    expect(meta.content).toBe("#e4eaf3")
    main.scrollTop = 0
    fireEvent.scroll(main)
    expect(meta.content).toBe("#f0f4f9")
    main.scrollTop = 200
    fireEvent.scroll(main)
    unmount()
    expect(meta.content).toBe("#f0f4f9")
    meta.remove()
  })

  it("marks the document while mounted, so that it doesn't scroll", () => {
    const { unmount } = renderAt("/pozos")
    expect(document.documentElement.dataset.shell).toBe("")
    unmount()
    expect(document.documentElement.dataset.shell).toBeUndefined()
  })
})

describe("AppShell on a wider screen", () => {
  beforeEach(() => mockScreen(false))

  it("puts the focus on the content of each page, so that the keys scroll it", () => {
    renderAt("/pozos")
    const main = screen.getByRole("main", { name: "Pozos" })
    expect(main).toHaveFocus()
    const link = screen.getByRole("link", { name: "Historial" })
    link.focus()
    fireEvent.click(link)
    expect(screen.getByRole("main", { name: "Historial" })).toHaveFocus()
  })

  it("leaves the focus where the page puts it", () => {
    renderAt("/campo")
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveFocus()
  })

  it("leaves the focus in a dialog that is open", () => {
    const dialog = document.createElement("div")
    dialog.setAttribute("role", "dialog")
    dialog.innerHTML = "<button>Aceptar</button>"
    document.body.append(dialog)
    dialog.querySelector("button")!.focus()
    renderAt("/pozos")
    expect(dialog.querySelector("button")).toHaveFocus()
    dialog.remove()
  })

  it("has the page's title and actions inside the page", () => {
    renderAt("/pozos/1")
    const main = screen.getByRole("main")
    expect(main).toContainElement(screen.getByRole("heading", { level: 1 }))
    expect(main).toContainElement(screen.getByRole("button", { name: "Siguiente ronda" }))
    expect(document.querySelector('[data-slot="navigation-bar"]')).toBeNull()
  })

  it("collapses the navigation where there's room for it, and remembers", () => {
    mockScreen(false, 1280)
    const { unmount } = renderAt("/pozos")
    const nav = () => screen.getByRole("navigation", { name: "Principal" })
    const menu = () => screen.getByRole("button", { name: "Menú principal" })
    expect(nav()).toHaveAttribute("data-expanded")
    expect(menu()).toHaveAttribute("aria-expanded", "true")
    fireEvent.click(menu())
    expect(nav()).not.toHaveAttribute("data-expanded")
    unmount()
    renderAt("/pozos")
    expect(nav()).not.toHaveAttribute("data-expanded")
    fireEvent.click(menu())
    expect(nav()).toHaveAttribute("data-expanded")
  })

  it("opens the navigation over the page elsewhere, until a destination is chosen", async () => {
    renderAt("/pozos")
    expect(screen.getByRole("navigation", { name: "Principal" })).not.toHaveAttribute("data-expanded")
    fireEvent.click(screen.getByRole("button", { name: "Menú principal" }))
    const drawer = await screen.findByRole("dialog", { name: "Menú principal" })
    fireEvent.click(within(drawer).getByRole("link", { name: "Historial" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(screen.getByRole("main", { name: "Historial" })).toHaveFocus()
  })

  it("doesn't bring that navigation back after a turn to a phone's width", async () => {
    const { rerender } = renderAt("/pozos")
    fireEvent.click(screen.getByRole("button", { name: "Menú principal" }))
    await screen.findByRole("dialog", { name: "Menú principal" })
    mockScreen(true)
    rerender(pageAt("/pozos"))
    mockScreen(false)
    rerender(pageAt("/pozos"))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(screen.getByRole("button", { name: "Menú principal" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })
})
