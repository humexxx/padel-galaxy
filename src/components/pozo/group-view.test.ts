import { describe, expect, it } from "vitest"

import { DEFAULT_CONFIG, createPozo } from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"

import {
  defaultPeriod,
  nextPeriodWithPozos,
  readGroupView,
  writeGroupView,
  type GroupView,
} from "./group-view"

const NOW = new Date(2026, 11, 23, 20)

function finishedOn(...dates: [month: number, day: number, year?: number][]): Pozo[] {
  return dates.map(([month, day, year = 2026]) => ({
    ...createPozo({ name: "P", ownerId: "o", players: [], config: DEFAULT_CONFIG }),
    status: "finished" as const,
    finishedAt: new Date(year, month - 1, day, 22).getTime(),
  }))
}

describe("the group's view in the URL", () => {
  const plain: GroupView = {
    period: null,
    metric: "games",
    weekly: false,
    expanded: false,
    lines: null,
  }

  it("adds nothing to the link while nothing was touched", () => {
    expect(writeGroupView(plain).toString()).toBe("")
    expect(readGroupView(new URLSearchParams())).toEqual(plain)
  })

  it("comes back the same", () => {
    const view: GroupView = {
      period: "semester",
      metric: "matchesWon",
      weekly: true,
      expanded: true,
      lines: ["ana", null, "leo"],
    }
    const params = new URLSearchParams(writeGroupView(view).toString())
    expect(readGroupView(params)).toEqual(view)
  })

  it("tells nobody on the chart from the default lines", () => {
    const params = writeGroupView({ ...plain, lines: [null, null] })
    expect(readGroupView(params).lines).toEqual([null, null])
    expect(readGroupView(new URLSearchParams("jugadores="))).toEqual({ ...plain, lines: [null] })
  })

  it("ignores what it doesn't know", () => {
    expect(readGroupView(new URLSearchParams("periodo=siglo&orden=suerte"))).toEqual(plain)
  })
})

describe("defaultPeriod", () => {
  it("is the shortest one with two pozos to compare", () => {
    expect(defaultPeriod(finishedOn([12, 16], [12, 9], [3, 3]), NOW)).toBe("month")
    expect(defaultPeriod(finishedOn([12, 16], [11, 11], [3, 3]), NOW)).toBe("quarter")
    expect(defaultPeriod(finishedOn([12, 16], [8, 11], [3, 3]), NOW)).toBe("semester")
    expect(defaultPeriod(finishedOn([12, 16], [3, 3]), NOW)).toBe("year")
    expect(defaultPeriod(finishedOn([12, 16], [3, 3, 2025]), NOW)).toBe("all")
  })

  it("settles for one when there are no more", () => {
    expect(defaultPeriod(finishedOn([11, 11]), NOW)).toBe("quarter")
    expect(defaultPeriod(finishedOn([11, 11, 2025]), NOW)).toBe("all")
  })

  it("doesn't count a pozo that hasn't finished", () => {
    const [playing] = finishedOn([12, 23])
    expect(
      defaultPeriod([{ ...playing, status: "playing" }, ...finishedOn([11, 3], [11, 11])], NOW),
    ).toBe("quarter")
  })
})

describe("nextPeriodWithPozos", () => {
  it("offers the next period that has something", () => {
    const pozos = finishedOn([8, 11])
    expect(nextPeriodWithPozos(pozos, "month", NOW)).toBe("semester")
    expect(nextPeriodWithPozos(pozos, "all", NOW)).toBeNull()
  })
})
