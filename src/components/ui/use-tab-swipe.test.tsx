// @vitest-environment jsdom
import { createPortal } from "react-dom"
import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useTabSwipe } from "./use-tab-swipe"

type Tab = "a" | "b" | "c"
const TABS = ["a", "b", "c"] as const
const onChange = vi.fn<(tab: Tab) => void>()

function Panels({ value = "b" }: { value?: Tab }) {
  const swipe = useTabSwipe({ value, values: TABS, onChange })
  return (
    <div data-testid="panels" {...swipe}>
      <p>contenido</p>
      <input aria-label="Nombre" />
      <div data-testid="strip" style={{ overflowX: "auto" }}>
        <span>ronda 1</span>
      </div>
      <div style={{ touchAction: "pan-y" }}>gráfico</div>
      {createPortal(<p>hoja</p>, document.body)}
    </div>
  )
}

type Point = [x: number, y: number]

function drag(el: Element, ...points: Point[]) {
  const touch = ([clientX, clientY]: Point) => ({ clientX, clientY })
  fireEvent.touchStart(el, { touches: [touch(points[0])] })
  for (const point of points.slice(1)) fireEvent.touchMove(el, { touches: [touch(point)] })
  fireEvent.touchEnd(el, { touches: [], changedTouches: [touch(points.at(-1)!)] })
}

beforeEach(() => {
  onChange.mockClear()
  window.innerWidth = 390
})

describe("useTabSwipe", () => {
  it("goes to the tab on the side the finger comes from", () => {
    render(<Panels />)
    const el = screen.getByText("contenido")
    drag(el, [300, 400], [260, 402], [200, 410])
    expect(onChange).toHaveBeenLastCalledWith("c")
    drag(el, [100, 400], [140, 402], [200, 410])
    expect(onChange).toHaveBeenLastCalledWith("a")
  })

  it("stays on the last tab", () => {
    render(<Panels value="c" />)
    drag(screen.getByText("contenido"), [300, 400], [250, 400], [100, 400])
    expect(onChange).not.toHaveBeenCalled()
  })

  it.each<[string, Point[]]>([
    ["short", [[200, 400], [180, 400], [150, 400]]],
    ["a scroll that ends sideways", [[200, 400], [202, 380], [60, 350]]],
    ["sideways and then down", [[300, 200], [280, 200], [230, 400]]],
    ["from the left edge, which is the system's", [[10, 400], [60, 400], [200, 400]]],
    ["from the right edge", [[380, 400], [300, 400], [200, 400]]],
  ])("ignores a drag that is %s", (_, points) => {
    render(<Panels />)
    drag(screen.getByText("contenido"), ...points)
    expect(onChange).not.toHaveBeenCalled()
  })

  it("ignores two fingers", () => {
    render(<Panels />)
    const el = screen.getByText("contenido")
    const one = { clientX: 300, clientY: 400 }
    fireEvent.touchStart(el, { touches: [one] })
    fireEvent.touchMove(el, { touches: [{ ...one, clientX: 250 }] })
    fireEvent.touchStart(el, { touches: [one, one] })
    fireEvent.touchEnd(el, { touches: [], changedTouches: [{ ...one, clientX: 100 }] })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("leaves alone what moves sideways by itself, fields and sheets", () => {
    render(<Panels />)
    const strip = screen.getByTestId("strip")
    Object.defineProperties(strip, { scrollWidth: { value: 600 }, clientWidth: { value: 300 } })
    for (const el of [
      screen.getByText("ronda 1"),
      screen.getByText("gráfico"),
      screen.getByRole("textbox"),
      screen.getByText("hoja"),
    ]) {
      drag(el, [300, 400], [250, 400], [150, 400])
    }
    expect(onChange).not.toHaveBeenCalled()
  })
})
