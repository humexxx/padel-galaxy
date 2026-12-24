// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter, useLocation, useNavigationType } from "react-router"
import { describe, expect, it, vi } from "vitest"

import { CalendarMonthIcon, GroupIcon, TrophyIcon } from "@/components/icons"
import type { NavItem } from "@/hooks/use-nav-items"

import { NavigationRail } from "./navigation-rail"

const DESTINATIONS = [
  { label: "Pozos", to: "/pozos", icon: TrophyIcon },
  { label: "Clases", to: "/clases", icon: CalendarMonthIcon },
  { label: "Jugadores", to: "/jugadores", icon: GroupIcon },
]

function Visit() {
  const { pathname, search } = useLocation()
  return <output>{`${useNavigationType()} ${pathname}${search}`}</output>
}

function renderAt(path: string, { admin = true, expanded = false } = {}) {
  const items: NavItem[] = DESTINATIONS.filter((d) => admin || d.to !== "/clases").map((d) => ({
    ...d,
    active: path.startsWith(d.to),
    current: path === d.to,
  }))
  const onReselect = vi.fn()
  render(
    <MemoryRouter initialEntries={[path]}>
      <NavigationRail items={items} onReselect={onReselect} expanded={expanded} />
      <Visit />
    </MemoryRouter>,
  )
  return onReselect
}

describe("NavigationRail", () => {
  it("creates what the section is about", () => {
    renderAt("/pozos")
    expect(screen.getByRole("link", { name: "Nuevo pozo" })).toHaveAttribute("href", "/pozos/nuevo")
  })

  it("follows the section", () => {
    renderAt("/clases")
    expect(screen.getByRole("link", { name: "Agendar clase" })).toHaveAttribute(
      "href",
      "/clases?nueva=1",
    )
    expect(screen.queryByRole("link", { name: "Nuevo pozo" })).not.toBeInTheDocument()
  })

  it("goes to another page to create, but doesn't count a form over this one as a visit", () => {
    renderAt("/pozos")
    fireEvent.click(screen.getByRole("link", { name: "Nuevo pozo" }))
    expect(screen.getByRole("status")).toHaveTextContent("PUSH /pozos/nuevo")
    cleanup()
    renderAt("/clases")
    fireEvent.click(screen.getByRole("link", { name: "Agendar clase" }))
    expect(screen.getByRole("status")).toHaveTextContent("REPLACE /clases?nueva=1")
  })

  it.each(["/jugadores", "/pozos/nuevo"])("asks what to create on %s", async (path) => {
    renderAt(path)
    fireEvent.click(screen.getByRole("button", { name: "Nuevo" }))
    expect(await screen.findByRole("menuitem", { name: "Pozo" })).toHaveAttribute(
      "href",
      "/pozos/nuevo",
    )
    expect(screen.getByRole("menuitem", { name: "Clase" })).toHaveAttribute(
      "href",
      "/clases?nueva=1",
    )
  })

  it("offers nothing to create to who can't", () => {
    renderAt("/pozos", { admin: false })
    expect(screen.queryByRole("link", { name: "Nuevo pozo" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Nuevo" })).not.toBeInTheDocument()
  })

  it("goes back to the top when the current section is tapped again", () => {
    const onReselect = renderAt("/pozos")
    fireEvent.click(screen.getByRole("link", { name: "Pozos" }))
    expect(onReselect).toHaveBeenCalledOnce()
  })

  it("leaves a detail for its section", () => {
    const onReselect = renderAt("/pozos/123")
    fireEvent.click(screen.getByRole("link", { name: "Pozos" }))
    expect(onReselect).not.toHaveBeenCalled()
  })

  it.each([true, false])("says what the count is (expanded: %s)", (expanded) => {
    const item = { ...DESTINATIONS[0], active: true, current: true, count: 6 }
    render(
      <MemoryRouter>
        <NavigationRail items={[item]} onReselect={() => undefined} expanded={expanded} />
      </MemoryRouter>,
    )
    expect(screen.getByRole("link")).toHaveAccessibleName(/^Pozos\s?, 6 sin terminar$/)
  })

  it("says what the create button does once there's room, and in a tooltip until then", () => {
    renderAt("/pozos")
    expect(screen.queryByText("Nuevo pozo")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Nuevo pozo" })).toHaveAttribute("data-tooltip")
    cleanup()
    renderAt("/pozos", { expanded: true })
    expect(screen.getByText("Nuevo pozo")).toBeInTheDocument()
  })
})
