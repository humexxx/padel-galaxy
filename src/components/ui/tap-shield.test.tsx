// @vitest-environment jsdom
import { act, fireEvent, render } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { TapShield } from "./tap-shield"

const shield = () => document.querySelector("[data-slot=tap-shield]")

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
})

it("covers the page for a moment after the tap that closed it", () => {
  const { unmount } = render(<TapShield />)
  fireEvent.click(document.body)
  act(() => vi.advanceTimersByTime(200))
  unmount()
  expect(shield()).not.toBeNull()
  vi.advanceTimersByTime(250)
  expect(shield()).toBeNull()
})

it("stays out of the way when it wasn't a tap, or was long ago", () => {
  render(<TapShield />).unmount()
  expect(shield()).toBeNull()

  const { unmount } = render(<TapShield />)
  fireEvent.click(document.body)
  act(() => vi.advanceTimersByTime(1000))
  unmount()
  expect(shield()).toBeNull()
})
