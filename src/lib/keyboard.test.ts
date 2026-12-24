// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { isTypingTarget, watchKeyboard } from "./keyboard"

const SCREEN = 812
const KEYBOARD = 370

class FakeViewport extends EventTarget {
  height = SCREEN
  offsetTop = 0
  scale = 1
}

describe("watchKeyboard", () => {
  const root = document.documentElement
  let vv: FakeViewport
  let stop: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    vv = new FakeViewport()
    Object.defineProperty(window, "visualViewport", { value: vv, configurable: true })
    Object.defineProperty(root, "clientHeight", { value: SCREEN, configurable: true })
    window.scrollTo = vi.fn(() => {
      vv.offsetTop = 0
    }) as unknown as typeof window.scrollTo
    document.body.innerHTML = `
      <div id="scroller" style="overflow-y: auto">
        <input id="name" type="text" />
        <input id="courts" type="number" />
        <input id="check" type="checkbox" />
        <button id="button">x</button>
      </div>`
    stop = watchKeyboard(window)
  })

  afterEach(() => {
    stop()
    vi.useRealTimers()
  })

  const el = (id: string) => document.getElementById(id) as HTMLElement

  function focus(id: string) {
    el(id).focus()
    vi.advanceTimersByTime(0)
  }
  function resize(height: number, offsetTop = 0) {
    vv.height = height
    vv.offsetTop = offsetTop
    vv.dispatchEvent(new Event("resize"))
  }
  function pan(offsetTop: number) {
    vv.offsetTop = offsetTop
    vv.dispatchEvent(new Event("scroll"))
  }
  const state = () => [root.dataset.keyboard, root.style.getPropertyValue("--keyboard")]
  const OPEN = ["open", `${KEYBOARD}px`]
  const CLOSED = [undefined, ""]

  it("publishes how much of the page the keyboard covers", () => {
    focus("name")
    resize(SCREEN - KEYBOARD)
    expect(state()).toEqual(OPEN)
    resize(SCREEN)
    expect(state()).toEqual(CLOSED)
  })

  it("doesn't trust focus alone: a field can have it with no keyboard on screen", () => {
    focus("name")
    expect(state()).toEqual(CLOSED)
  })

  function shrinkWindow(height: number) {
    Object.defineProperty(root, "clientHeight", { value: height, configurable: true })
    resize(height)
  }

  it("doesn't take a shorter window for a keyboard", () => {
    shrinkWindow(600)
    focus("name")
    expect(state()).toEqual(CLOSED)
  })

  it("notices a keyboard that shrinks the page instead of covering it", () => {
    focus("name")
    shrinkWindow(SCREEN - KEYBOARD)
    expect(state()).toEqual(["open", "0px"])
  })

  it("remembers a keyboard that shrinks the page from one field to the next", () => {
    focus("name")
    shrinkWindow(SCREEN - KEYBOARD)
    el("name").blur()
    vi.advanceTimersByTime(60)
    expect(state()).toEqual(CLOSED)
    focus("courts")
    expect(state()).toEqual(["open", "0px"])
  })

  it("takes the window as shorter when it stays so with no field in use", () => {
    focus("name")
    shrinkWindow(SCREEN - KEYBOARD)
    el("name").blur()
    vi.advanceTimersByTime(1000)
    focus("name")
    expect(state()).toEqual(CLOSED)
  })

  it("notices the keyboard was dismissed while the field keeps its focus", () => {
    focus("name")
    resize(SCREEN - KEYBOARD)
    resize(SCREEN)
    expect(document.activeElement).toBe(el("name"))
    expect(state()).toEqual(CLOSED)
  })

  it("notices the keyboard went away while the app was in the background", () => {
    focus("name")
    resize(SCREEN - KEYBOARD)
    vv.height = SCREEN
    document.dispatchEvent(new Event("visibilitychange"))
    expect(state()).toEqual(CLOSED)
  })

  it("stays open when moving from one field to the next", () => {
    focus("name")
    resize(SCREEN - KEYBOARD)
    el("name").blur()
    el("courts").focus()
    vi.advanceTimersByTime(0)
    expect(state()).toEqual(OPEN)
  })

  it("ignores the browser's own bars and pinch-zoom", () => {
    focus("name")
    resize(SCREEN - 80)
    expect(state()).toEqual(CLOSED)
    vv.scale = 2
    resize(SCREEN / 2)
    expect(state()).toEqual(CLOSED)
  })

  it("puts the page back every time iOS pans it, also after the keyboard is up", () => {
    focus("courts")
    resize(SCREEN - KEYBOARD)
    expect(window.scrollTo).not.toHaveBeenCalled()
    pan(KEYBOARD)
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
    pan(28)
    expect(window.scrollTo).toHaveBeenCalledTimes(2)
    expect(state()).toEqual(OPEN)
  })

  it("doesn't wait for the viewport when the document says it was scrolled", () => {
    focus("courts")
    vv.offsetTop = 304
    window.dispatchEvent(new Event("scroll"))
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it("puts the page back when the keyboard closes and iOS leaves it panned", () => {
    focus("courts")
    resize(SCREEN - KEYBOARD)
    resize(SCREEN, 200)
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  it("brings each field into view once, and then lets the user scroll away", () => {
    const scroller = el("scroller")
    Object.defineProperty(scroller, "scrollHeight", { value: 2000 })
    Object.defineProperty(scroller, "clientHeight", { value: SCREEN - KEYBOARD })
    scroller.getBoundingClientRect = () => new DOMRect(0, 64, 402, SCREEN - KEYBOARD - 64)
    el("courts").getBoundingClientRect = () => new DOMRect(0, 700, 402, 48)
    el("name").getBoundingClientRect = () => new DOMRect(0, 600, 402, 48)

    focus("courts")
    resize(SCREEN - KEYBOARD)
    expect(scroller.scrollTop).toBe(748 + 24 - 442)

    scroller.scrollTop = 0
    pan(10)
    expect(scroller.scrollTop).toBe(0)

    focus("name")
    expect(scroller.scrollTop).toBe(648 + 24 - 442)
  })

  it("ignores controls that don't raise a keyboard", () => {
    for (const id of ["check", "button"]) {
      focus(id)
      resize(SCREEN - KEYBOARD)
      expect(state()).toEqual(CLOSED)
      expect(isTypingTarget(el(id))).toBeFalsy()
    }
  })

  it("cleans up", () => {
    focus("name")
    resize(SCREEN - KEYBOARD)
    stop()
    expect(state()).toEqual(CLOSED)
    resize(SCREEN - KEYBOARD)
    expect(state()).toEqual(CLOSED)
    stop = () => undefined
  })
})
