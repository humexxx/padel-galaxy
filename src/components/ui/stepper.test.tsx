// @vitest-environment jsdom
import * as React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { Stepper } from "./stepper"

function Courts({ start = 1 }: { start?: number }) {
  const [value, setValue] = React.useState(start)
  return <Stepper label="Canchas" value={value} onChange={setValue} min={1} max={12} />
}
const more = () => screen.getByRole("button", { name: "Más: Canchas" })
const value = () => Number(screen.getByRole("status").textContent)
/** In small steps, so that it renders between one repetition and the next. */
function wait(ms: number) {
  for (let t = 0; t < ms; t += 10) act(() => vi.advanceTimersByTime(10))
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe("Stepper", () => {
  it("moves one step per tap", () => {
    render(<Courts />)
    fireEvent.pointerDown(more(), { button: 0 })
    wait(100)
    fireEvent.pointerUp(more())
    fireEvent.click(more(), { detail: 1 })
    wait(2000)
    expect(value()).toBe(2)
  })

  it("repeats while it is held, faster and faster, and letting go adds nothing", () => {
    render(<Courts />)
    fireEvent.pointerDown(more(), { button: 0 })
    wait(600)
    const early = value()
    expect(early).toBeGreaterThan(1)
    wait(600)
    const late = value()
    expect(late - early).toBeGreaterThan(early - 1)
    fireEvent.pointerUp(more())
    fireEvent.click(more(), { detail: 1 })
    wait(2000)
    expect(value()).toBe(late)
    fireEvent.click(more(), { detail: 0 })
    expect(value()).toBe(late + 1)
  })

  it.each(["pointerLeave", "pointerCancel"] as const)("stops on %s", (event) => {
    render(<Courts />)
    fireEvent.pointerDown(more(), { button: 0 })
    fireEvent[event](more())
    wait(2000)
    expect(value()).toBe(1)
  })

  it("stops at the limit, and keeps the focus there", () => {
    render(<Courts start={11} />)
    more().focus()
    fireEvent.click(more())
    expect(value()).toBe(12)
    expect(more()).toHaveFocus()
    expect(more()).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(more())
    expect(value()).toBe(12)
  })
})
