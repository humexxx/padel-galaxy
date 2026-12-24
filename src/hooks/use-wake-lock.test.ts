// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { useNow } from "./use-now"
import { useWakeLock } from "./use-wake-lock"

const release = vi.fn(async () => {})
const request = vi.fn(async () => ({ release }))
let visibility: DocumentVisibilityState

const show = (next: DocumentVisibilityState) =>
  act(async () => {
    visibility = next
    document.dispatchEvent(new Event("visibilitychange"))
  })

beforeEach(() => {
  vi.clearAllMocks()
  visibility = "visible"
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility)
  Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true })
})
afterEach(() => {
  Reflect.deleteProperty(navigator, "wakeLock")
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it("keeps the screen on while active, also after coming back to the page", async () => {
  const { rerender } = renderHook(({ active }) => useWakeLock(active), {
    initialProps: { active: true },
  })
  await show("hidden")
  expect(request).toHaveBeenCalledTimes(1)
  await show("visible")
  expect(request).toHaveBeenCalledTimes(2)
  rerender({ active: false })
  expect(release).toHaveBeenCalled()
  await show("visible")
  expect(request).toHaveBeenCalledTimes(2)
})

it("lets go of a lock that arrives when it is no longer wanted", async () => {
  const { unmount } = renderHook(() => useWakeLock(true))
  unmount()
  await act(async () => {})
  expect(release).toHaveBeenCalledOnce()
})

it("does nothing where the browser can't", () => {
  Reflect.deleteProperty(navigator, "wakeLock")
  expect(() => renderHook(() => useWakeLock(true))).not.toThrow()
})

it("useNow is on time as soon as the page is back", async () => {
  vi.useFakeTimers({ now: 1_000 })
  const { result } = renderHook(() => useNow(60_000))
  vi.setSystemTime(90_000_000)
  await show("visible")
  expect(result.current).toBe(90_000_000)
})
