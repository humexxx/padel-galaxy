// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { afterEach, describe, expect, it, vi } from "vitest"

// Firebase is most of what the app weighs. One import too many in a component
// that this page borrows from the app would bring it all along.
const { forbidden } = vi.hoisted(() => ({
  forbidden: () => {
    throw new Error("The landing page must not load Firebase")
  },
}))
vi.mock("firebase/app", forbidden)
vi.mock("firebase/auth", forbidden)
vi.mock("firebase/firestore", forbidden)

import { LandingPage } from "./landing"

function open() {
  const { container } = render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )
  return container
}

afterEach(() => {
  window.location.hash = ""
  vi.restoreAllMocks()
})

describe("LandingPage", () => {
  it("has a target for every link to a section", () => {
    const anchors = [...open().querySelectorAll('a[href^="#"]')]
    expect(anchors.length).toBeGreaterThan(0)
    for (const anchor of anchors) {
      expect(document.getElementById(anchor.getAttribute("href")!.slice(1))).toBeInTheDocument()
    }
  })

  it("leads to signing in and to creating an account", () => {
    open()
    expect(screen.getByRole("link", { name: "Ingresar" })).toHaveAttribute("href", "/login")
    for (const link of screen.getAllByRole("link", { name: "Crear cuenta" })) {
      expect(link).toHaveAttribute("href", "/login?mode=signup")
    }
  })

  it("keeps its pictures out of the keyboard's and the screen reader's way", () => {
    const pictures = open().querySelectorAll("[data-slot=picture], [data-slot=ball-planet]")
    expect(pictures.length).toBeGreaterThan(0)
    for (const picture of pictures) {
      expect(picture).toHaveAttribute("aria-hidden", "true")
      expect(picture.querySelector("a, button, input, select, textarea, [tabindex]")).toBeNull()
    }
  })

  it("starts at the section of the link that opened it", () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView")
    window.location.hash = "#stats"
    open()
    expect(scroll.mock.contexts).toEqual([document.getElementById("stats")])
  })
})
