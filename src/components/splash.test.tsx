// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Splash } from "./splash"

const page = new DOMParser().parseFromString(readFileSync("index.html", "utf8"), "text/html")
const css = readFileSync("src/index.css", "utf8")

describe("the start screen", () => {
  it("is the same in index.html, which paints it first, and in the app, which takes over", () => {
    const first = page.querySelector("#root > *")!
    const { container } = render(<Splash />)
    const next = container.firstElementChild!
    for (const attribute of ["class", "role", "aria-label"]) {
      expect(next.getAttribute(attribute)).toBe(first.getAttribute(attribute))
    }
    const mark = (el: Element) => el.querySelector("path")!.getAttribute("d")
    expect(mark(next)).toBe(mark(first))
  })

  it("has the app's own colours", () => {
    const styles = page.querySelector("style")!.textContent!
    for (const name of ["background", "primary"]) {
      const values = [...css.matchAll(new RegExp(`^  --${name}: (#[0-9a-f]{6});`, "gm"))]
      // One for each theme.
      expect(values.length).toBeGreaterThanOrEqual(2)
      for (const [, value] of values.slice(0, 2)) expect(styles).toContain(value)
    }
  })
})

describe("the theme of the first paint", () => {
  const html = document.documentElement
  const originalMatchMedia = window.matchMedia
  afterEach(() => {
    window.matchMedia = originalMatchMedia
    localStorage.clear()
    html.className = ""
    html.style.colorScheme = ""
  })

  it.each([
    { chosen: null, phone: "light", expected: "light" },
    { chosen: null, phone: "dark", expected: "dark" },
    { chosen: "system", phone: "dark", expected: "dark" },
    { chosen: "light", phone: "dark", expected: "light" },
    { chosen: "dark", phone: "light", expected: "dark" },
  ])("is $expected on a $phone phone with $chosen chosen", ({ chosen, phone, expected }) => {
    if (chosen) localStorage.setItem("theme", chosen)
    window.matchMedia = vi.fn(
      (query: string) => ({ matches: query.includes(phone) }) as MediaQueryList,
    )
    new Function(page.querySelector("script:not([src])")!.textContent!)()
    expect(html.className).toBe(expected)
    expect(html.style.colorScheme).toBe(expected)
  })
})
