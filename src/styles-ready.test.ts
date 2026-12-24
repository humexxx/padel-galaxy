// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { stylesReady } from "./styles-ready"

let link: HTMLLinkElement
let state: DocumentReadyState

beforeEach(() => {
  vi.useFakeTimers()
  state = "interactive"
  vi.spyOn(document, "readyState", "get").mockImplementation(() => state)
  // Without an address jsdom doesn't load it, so its `sheet` stays null.
  link = document.createElement("link")
  link.rel = "stylesheet"
  document.body.append(link)
})
afterEach(() => {
  link.remove()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function isReady(promise: Promise<void>) {
  let ready = false
  void promise.then(() => (ready = true))
  await vi.advanceTimersByTimeAsync(0)
  return ready
}

describe("stylesReady", () => {
  it("doesn't wait where there is no stylesheet to wait for", async () => {
    link.remove()
    expect(await isReady(stylesReady())).toBe(true)
  })

  it("doesn't wait for one that has arrived", async () => {
    Object.defineProperty(link, "sheet", { value: {} })
    expect(await isReady(stylesReady())).toBe(true)
  })

  it.each(["load", "error"])("waits for its %s", async (event) => {
    const ready = stylesReady()
    expect(await isReady(ready)).toBe(false)
    link.dispatchEvent(new Event(event))
    expect(await isReady(ready)).toBe(true)
  })

  it("goes on when it had already failed", async () => {
    const ready = stylesReady()
    window.dispatchEvent(new Event("load"))
    expect(await isReady(ready)).toBe(true)

    state = "complete"
    expect(await isReady(stylesReady())).toBe(true)
  })

  it("goes on when it never comes", async () => {
    const ready = stylesReady()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await isReady(ready)).toBe(true)
  })
})
