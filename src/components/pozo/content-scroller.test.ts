// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import { showMatch } from "./content-scroller"

function place(el: HTMLElement, top: number, height: number) {
  el.getBoundingClientRect = () => new DOMRect(0, top, 300, height)
  Object.defineProperty(el, "offsetHeight", { value: height })
}

/** One match at 400 px whose first team has its names above its score, as with
 *  large text, in a page that leaves `height` px over the pad. */
function setUp(height: number, cardHeight: number) {
  document.body.innerHTML = `
    <main id="contenido"><div id="rounds"><article data-match="m1">
      <div id="line"><button data-side="A"></button></div>
    </article></div></main>`
  const get = (selector: string) => document.querySelector<HTMLElement>(selector)!
  const content = get("#contenido")
  Object.defineProperty(content, "clientHeight", { value: height })
  place(content, 0, height)
  place(get("#rounds"), 300, 2000)
  place(get("[data-match]"), 400, cardHeight)
  place(get("#line"), 440, 240)
  place(get("[data-side]"), 560, 112)
  const scrollTo = vi.fn()
  content.scrollTo = scrollTo as unknown as typeof content.scrollTo
  showMatch(get("#rounds"), "m1", "A")
  return scrollTo.mock.calls[0][0].top
}

describe("showMatch", () => {
  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("stops where the match begins when the whole of it fits", () => {
    expect(setUp(320, 300)).toBe(392)
  })

  it("shows the names with their score when only the team's line fits", () => {
    expect(setUp(260, 570)).toBe(432)
  })

  it("shows the score when not even the line fits", () => {
    expect(setUp(170, 570)).toBe(552)
  })
})
