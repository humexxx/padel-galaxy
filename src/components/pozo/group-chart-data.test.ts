import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { isoWeekKey, type PlayerPozoEntry } from "@/lib/group-stats"

import {
  axisTicks,
  chartStops,
  fillSlots,
  labelledStops,
  lineStyle,
  MAX_LINES,
  shortNames,
  spreadLabels,
  toggleSlot,
} from "./group-chart-data"

function entry(playerId: string, day: number, gamesWon: number, pozoId = `pozo-${day}`) {
  const date = new Date(2026, 11, day, 22)
  return {
    playerId,
    playerName: playerId,
    pozoId,
    pozoName: `Pozo del ${day}`,
    date: date.getTime(),
    weekKey: isoWeekKey(date),
    gamesWon,
    matchesWon: 1,
    points: 3,
  } as PlayerPozoEntry
}

// Dates of the current year are written without it.
beforeAll(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 23), toFake: ["Date"] })
})
afterAll(() => {
  vi.useRealTimers()
})

describe("chartStops", () => {
  it("has one stop per pozo, in order, with only who played it", () => {
    const stops = chartStops(
      [entry("ana", 16, 30), entry("ana", 9, 20), entry("leo", 16, 25)],
      "games",
      false,
    )
    expect(stops.map((s) => s.title)).toEqual(["Pozo del 9", "Pozo del 16"])
    expect([...stops[0].values]).toEqual([["ana", 20]])
    expect([...stops[1].values]).toEqual([
      ["ana", 30],
      ["leo", 25],
    ])
  })

  it("reads the metric it's asked for", () => {
    const [stop] = chartStops([entry("ana", 9, 20)], "points", false)
    expect(stop.values.get("ana")).toBe(3)
  })

  it("joins the week when only the best of it counts", () => {
    // Each one's best came from a different pozo of the same week.
    const stops = chartStops([entry("ana", 14, 30), entry("leo", 17, 25)], "games", true)
    expect(stops).toHaveLength(1)
    expect(stops[0].title).toBe("Semana del 14 de diciembre")
    expect(stops[0].values.size).toBe(2)
  })
})

describe("the slots of the lines", () => {
  const present = new Set(["ana", "leo", "sol", "teo", "uma"])

  it("keeps everyone's colour when someone leaves and someone comes in", () => {
    const without = toggleSlot(["ana", "leo", "sol"], "leo", present)!
    expect(without).toEqual(["ana", null, "sol"])
    expect(toggleSlot(without, "teo", present)).toEqual(["ana", "teo", "sol"])
  })

  it("follows a different top of the table without repainting who stays", () => {
    expect(fillSlots(["ana", "leo", "sol"], ["sol", "teo", "ana"])).toEqual(["ana", "teo", "sol"])
  })

  it("is full at the last style, unless someone there isn't in this period", () => {
    const full = Array.from({ length: MAX_LINES }, (_, i) => `p${i}`)
    expect(toggleSlot(full, "ana", new Set([...full, "ana"]))).toBeNull()
    const withoutP3 = new Set([...full.filter((id) => id !== "p3"), "ana"])
    expect(toggleSlot(full, "ana", withoutP3)).toEqual(
      full.map((id) => (id === "p3" ? "ana" : id)),
    )
  })

  it("never leaves it to the colour alone when two of them get close", () => {
    // Measured in both themes, for normal and colour-blind sight.
    const alike = [
      ["--chart-1", "--chart-4"],
      ["--chart-1", "--chart-5"],
      ["--chart-2", "--chart-3"],
      ["--chart-4", "--chart-5"],
    ]
    const styles = Array.from({ length: MAX_LINES }, (_, i) => lineStyle(i))
    for (const [i, a] of styles.entries()) {
      for (const b of styles.slice(i + 1)) {
        const close =
          a.color === b.color ||
          alike.some((pair) => pair.every((name) => `${a.color}${b.color}`.includes(name)))
        if (close) expect([a.stroke, a.point]).not.toEqual([b.stroke, b.point])
      }
    }
  })
})

describe("shortNames", () => {
  it("uses the first name, and more only when it's repeated", () => {
    const names = shortNames([
      { id: "1", name: "Martín Pérez" },
      { id: "2", name: "Martin Suárez" },
      { id: "3", name: "Lucía Gómez" },
      { id: "4", name: "Juan Ruiz" },
      { id: "5", name: "Juan Rey" },
    ])
    expect([...names.values()]).toEqual([
      "Martín P.",
      "Martin S.",
      "Lucía",
      "Juan Ruiz",
      "Juan Rey",
    ])
  })
})

describe("axisTicks", () => {
  it("goes from zero in round steps", () => {
    expect(axisTicks(0)).toEqual([0, 1])
    expect(axisTicks(6)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(axisTicks(44)).toEqual([0, 10, 20, 30, 40, 50])
  })
})

describe("labelledStops", () => {
  it("writes as many dates as fit, the last one always", () => {
    expect([...labelledStops(3, 5)].sort()).toEqual([0, 1, 2])
    expect([...labelledStops(20, 4)].sort((a, b) => a - b)).toEqual([5, 12, 19])
    expect([...labelledStops(20, 0)]).toEqual([19])
  })
})

describe("spreadLabels", () => {
  it("leaves alone the ones that don't touch", () => {
    expect(spreadLabels([100, 20, 60], 16, 0, 200)).toEqual([100, 20, 60])
  })

  it("opens the ones that do around their middle, in order", () => {
    expect(spreadLabels([50, 52], 16, 0, 200)).toEqual([43, 59])
    expect(spreadLabels([60, 60, 60], 16, 0, 200)).toEqual([44, 60, 76])
  })

  it("stays inside", () => {
    expect(spreadLabels([2, 0], 16, 0, 200)).toEqual([16, 0])
    expect(spreadLabels([198, 199, 30], 16, 0, 200)).toEqual([184, 200, 30])
  })
})
