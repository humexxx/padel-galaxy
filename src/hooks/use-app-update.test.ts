// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const reload = vi.hoisted(() => vi.fn(() => true))
const savedWithin = vi.hoisted(() => vi.fn(async () => true))
vi.mock("@/lib/reload-once", () => ({ reloadOnceForStaleChunk: reload }))
vi.mock("@/lib/storage", () => ({ savedWithin }))

import { useAppUpdate } from "@/hooks/use-app-update"

const page = (build: string) =>
  `<!doctype html><html><head><script type="module" src="/assets/index-${build}.js"></script></head></html>`

let published = "viejo"
const fetchMock = vi.fn(async () => new Response(page(published)))

async function comeBack(afterMinutes: number) {
  vi.setSystemTime(Date.now() + afterMinutes * 60_000)
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"))
    await vi.advanceTimersByTimeAsync(0)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("fetch", fetchMock)
  document.head.innerHTML = '<script type="module" src="/assets/index-viejo.js"></script>'
  published = "viejo"
  savedWithin.mockResolvedValue(true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  document.head.innerHTML = ""
})

function open() {
  return renderHook(({ path }) => useAppUpdate(path), { initialProps: { path: "/pozos" } })
}

async function go(view: ReturnType<typeof open>, path: string) {
  await act(async () => {
    view.rerender({ path })
    await vi.advanceTimersByTimeAsync(0)
  })
}

describe("useAppUpdate", () => {
  it("swaps in the published build at the next change of screen, not before", async () => {
    const view = open()
    published = "nuevo"
    await comeBack(30)
    expect(reload).not.toHaveBeenCalled()
    await go(view, "/clases")
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it("leaves an up-to-date app alone", async () => {
    const view = open()
    await comeBack(30)
    await go(view, "/clases")
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(reload).not.toHaveBeenCalled()
  })

  it("doesn't ask again on every quick switch between apps", async () => {
    open()
    await comeBack(1)
    await comeBack(1)
    expect(fetchMock).not.toHaveBeenCalled()
    await comeBack(5)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("waits for another screen while something is still unsent", async () => {
    const view = open()
    published = "nuevo"
    await comeBack(30)
    savedWithin.mockResolvedValueOnce(false)
    await go(view, "/clases")
    expect(reload).not.toHaveBeenCalled()
    await go(view, "/historial")
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it("keeps working without signal", async () => {
    const view = open()
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    await comeBack(30)
    await go(view, "/clases")
    expect(reload).not.toHaveBeenCalled()
  })
})
