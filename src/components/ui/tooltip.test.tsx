// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { Button } from "./button"
import { TooltipLayer } from "./tooltip"

function hover(el: Element, pointerType = "mouse") {
  act(() => {
    const event = new MouseEvent("pointerover", { bubbles: true })
    Object.defineProperty(event, "pointerType", { value: pointerType })
    el.dispatchEvent(event)
    vi.advanceTimersByTime(600)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe("TooltipLayer", () => {
  it("names the buttons that are only an icon", () => {
    render(
      <>
        <Button size="icon" aria-label="Más opciones" />
        <Button aria-label="Guardar los cambios">Guardar</Button>
        <TooltipLayer />
      </>,
    )
    hover(screen.getByRole("button", { name: "Más opciones" }))
    expect(screen.getByText("Más opciones")).toBeInTheDocument()

    hover(screen.getByRole("button", { name: "Guardar los cambios" }))
    expect(screen.queryByText("Guardar los cambios")).toBeNull()
  })

  it("stays away from fingers, and from a button whose menu is open", () => {
    render(
      <>
        <Button size="icon" aria-label="Volver" />
        <Button size="icon" aria-label="Más opciones" aria-haspopup="menu" aria-expanded />
        <TooltipLayer />
      </>,
    )
    hover(screen.getByRole("button", { name: "Volver" }), "touch")
    hover(screen.getByRole("button", { name: "Más opciones" }))
    expect(document.querySelector("[data-slot=tooltip]")).toBeNull()
  })

  it("goes before its time if the button is pressed", () => {
    render(
      <>
        <Button size="icon" aria-label="Volver" />
        <TooltipLayer />
      </>,
    )
    const button = screen.getByRole("button")
    act(() => {
      const event = new MouseEvent("pointerover", { bubbles: true })
      Object.defineProperty(event, "pointerType", { value: "mouse" })
      button.dispatchEvent(event)
      vi.advanceTimersByTime(200)
    })
    fireEvent.pointerDown(button)
    act(() => void vi.advanceTimersByTime(600))
    expect(document.querySelector("[data-slot=tooltip]")).toBeNull()
  })
})
