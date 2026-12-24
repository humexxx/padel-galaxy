// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { LineChart, rankingScale, valueScale, type LineChartPoint } from "./line-chart"

function makePoints(values: number[]): LineChartPoint[] {
  return values.map((value, i) => ({
    id: `p${i + 1}`,
    value,
    tick: `${i + 1} dic`,
    label: `Pozo ${i + 1}, ${value} games`,
  }))
}

const POINTS = makePoints([10, 25, 18, 40, 33])

function chart(points = POINTS) {
  return (
    <LineChart points={points} label="Games por pozo">
      {(point) => <output>{point.id}</output>}
    </LineChart>
  )
}

const slider = () => screen.getByRole("slider", { name: "Games por pozo" })
const shown = () => screen.getByRole("status").textContent

/** 100 px between one point and the next, from the left of the screen. */
function layOut() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    ...new DOMRect(0, 0, 400, 200).toJSON(),
  } as DOMRect)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("<LineChart />", () => {
  it("starts on the latest point and says it in words", () => {
    render(chart())
    expect(shown()).toBe("p5")
    expect(slider()).toHaveAttribute("aria-valuetext", "Pozo 5, 33 games")
    expect(slider()).toHaveAttribute("aria-valuenow", "5")
    expect(slider()).toHaveAttribute("aria-valuemax", "5")
  })

  it("moves along with the keyboard and stops at the ends", async () => {
    const user = userEvent.setup()
    render(chart())
    await user.tab()
    expect(slider()).toHaveFocus()

    await user.keyboard("{ArrowLeft}")
    expect(shown()).toBe("p4")
    await user.keyboard("{Home}{ArrowLeft}")
    expect(shown()).toBe("p1")
    await user.keyboard("{ArrowRight}")
    expect(shown()).toBe("p2")
    await user.keyboard("{End}{ArrowRight}")
    expect(shown()).toBe("p5")
  })

  it("a tap selects the closest point", () => {
    layOut()
    render(chart())
    fireEvent.click(slider(), { clientX: 130 })
    expect(shown()).toBe("p2")
    fireEvent.click(slider(), { clientX: 999 })
    expect(shown()).toBe("p5")
  })

  it("follows a finger that goes sideways, but not one that is scrolling the page", () => {
    layOut()
    render(chart())
    const finger = { pointerType: "touch", buttons: 1 }

    fireEvent.pointerDown(slider(), { ...finger, clientX: 200, clientY: 100 })
    fireEvent.pointerMove(slider(), { ...finger, clientX: 205, clientY: 60 })
    expect(shown()).toBe("p5")

    fireEvent.pointerDown(slider(), { ...finger, clientX: 200, clientY: 100 })
    fireEvent.pointerMove(slider(), { ...finger, clientX: 110, clientY: 95 })
    expect(shown()).toBe("p2")
  })

  it("a mouse passing by only previews", () => {
    layOut()
    render(chart())
    const mouse = { pointerType: "mouse", buttons: 0 }
    fireEvent.pointerMove(slider(), { ...mouse, clientX: 0, clientY: 50 })
    expect(shown()).toBe("p1")
    fireEvent.pointerLeave(slider(), mouse)
    expect(shown()).toBe("p5")
  })

  it("keeps the selected point when the figures change, and lets go of it when it's gone", async () => {
    const user = userEvent.setup()
    const { rerender } = render(chart())
    slider().focus()
    await user.keyboard("{Home}{ArrowRight}")
    expect(shown()).toBe("p2")

    rerender(chart(POINTS.map((p) => ({ ...p, value: p.value + 1 }))))
    expect(shown()).toBe("p2")

    rerender(chart(POINTS.slice(2)))
    expect(shown()).toBe("p5")
  })
})

describe("valueScale", () => {
  it("goes up in round steps that hold every value", () => {
    expect(valueScale([3, 45])).toEqual({ top: 45, bottom: 0, ticks: [0, 15, 30, 45] })
    expect(valueScale([18, 38])).toEqual({ top: 40, bottom: 10, ticks: [10, 20, 30, 40] })
  })

  it("gives a flat line some room", () => {
    expect(valueScale([5, 5, 5])).toEqual({ top: 6, bottom: 4, ticks: [4, 5, 6] })
    expect(valueScale([0, 0])).toEqual({ top: 1, bottom: 0, ticks: [0, 1] })
  })

  it("never draws more than five lines", () => {
    for (let min = 0; min < 60; min += 7) {
      for (let max = min; max < 400; max += 13) {
        const { top, bottom, ticks } = valueScale([min, max])
        expect(ticks.length).toBeLessThanOrEqual(5)
        expect(bottom).toBeLessThanOrEqual(min)
        expect(top).toBeGreaterThanOrEqual(max)
        expect([ticks[0], ticks[ticks.length - 1]]).toEqual([bottom, top])
      }
    }
  })
})

describe("rankingScale", () => {
  it("puts 1st at the top", () => {
    expect(rankingScale([4, 2, 5])).toEqual({ top: 1, bottom: 5, ticks: [1, 2, 3, 4, 5] })
  })

  it("has some height for someone who always wins", () => {
    expect(rankingScale([1, 1])).toEqual({ top: 1, bottom: 2, ticks: [1, 2] })
  })

  it("skips places when there are many", () => {
    const { ticks, bottom } = rankingScale([1, 24])
    expect(bottom).toBe(24)
    expect(ticks.length).toBeLessThanOrEqual(5)
    expect(ticks.every((t) => Number.isInteger(t) && t <= 24)).toBe(true)
  })
})
