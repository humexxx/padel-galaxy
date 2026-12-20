// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { isTypingTarget, watchKeyboard } from "./keyboard"

describe("watchKeyboard", () => {
  let stop: () => void
  let scrollTo: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()
    scrollTo = vi.fn()
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo
    window.requestAnimationFrame = (cb) => {
      cb(0)
      return 0
    }
    document.body.innerHTML = `
      <input id="a" type="number" />
      <input id="b" type="number" />
      <input id="c" type="checkbox" />
      <button id="btn">x</button>`
    stop = watchKeyboard(window)
  })

  afterEach(() => {
    stop()
    vi.useRealTimers()
  })

  const el = (id: string) => document.getElementById(id) as HTMLElement
  const state = () => document.documentElement.dataset.keyboard

  it("marks the keyboard open while a score input has focus", () => {
    el("a").focus()
    expect(state()).toBe("open")
  })

  it("stays open when moving from one field to the next", () => {
    el("a").focus()
    el("b").focus()
    vi.advanceTimersByTime(500)
    expect(state()).toBe("open")
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it("closes after leaving the fields, and nudges the scroll to re-place the bars", () => {
    el("a").focus()
    el("a").blur()
    expect(state()).toBe("open")
    vi.advanceTimersByTime(300)
    expect(state()).toBeUndefined()
    expect(scrollTo).toHaveBeenCalledTimes(2)
  })

  it("ignores controls that don't raise a keyboard", () => {
    el("c").focus()
    el("btn").focus()
    expect(state()).toBeUndefined()
    expect(isTypingTarget(el("c"))).toBe(false)
  })

  it("cleans up on unmount", () => {
    el("a").focus()
    stop()
    expect(state()).toBeUndefined()
    stop = () => undefined
  })
})
