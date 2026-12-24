import { describe, expect, it } from "vitest"

import {
  axisDates,
  filterHistory,
  formatMetric,
  metricUnit,
  metricValue,
  shortDate,
} from "./history"
import type { PlayerPozoStat } from "@/lib/player-stats"

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date(2026, 5, 30, 12).getTime()

function stat(extra: Partial<PlayerPozoStat> = {}): PlayerPozoStat {
  return {
    pozoId: "p1",
    pozoName: "Pozo",
    groupId: null,
    date: NOW,
    playerCount: 8,
    byPairs: false,
    gamesWon: 21,
    matchesWon: 3,
    matchesLost: 4,
    points: 9,
    finalPosition: 2,
    ...extra,
  }
}

describe("filterHistory", () => {
  const history = [
    stat({ pozoId: "old", date: NOW - 91 * DAY, groupId: "g1" }),
    stat({ pozoId: "quarter", date: NOW - 90 * DAY, groupId: "g2" }),
    stat({ pozoId: "month", date: NOW - 29 * DAY, groupId: null }),
    stat({ pozoId: "week", date: NOW - 7 * DAY, groupId: "g1" }),
  ]
  const ids = (period: Parameters<typeof filterHistory>[1]["period"], ...groups: string[]) =>
    filterHistory(history, { period, groupIds: new Set(groups) }, NOW).map((s) => s.pozoId)

  it("counts the days back from now, the last one included", () => {
    expect(ids("all")).toEqual(["old", "quarter", "month", "week"])
    expect(ids("90")).toEqual(["quarter", "month", "week"])
    expect(ids("30")).toEqual(["month", "week"])
    expect(ids("7")).toEqual(["week"])
  })

  it("keeps the pozos of any of the chosen groups", () => {
    expect(ids("all", "g1")).toEqual(["old", "week"])
    expect(ids("all", "g1", "g2")).toEqual(["old", "quarter", "week"])
    expect(ids("30", "g2")).toEqual([])
  })

  it("only shows pozos without a group while no group is chosen", () => {
    expect(ids("30")).toContain("month")
    expect(ids("30", "g1", "g2")).not.toContain("month")
  })
})

describe("a pozo's figure", () => {
  const read = (s: PlayerPozoStat, metric: Parameters<typeof metricValue>[1]) =>
    `${formatMetric(metricValue(s, metric), metric)} ${metricUnit(s, metric)}`

  it("reads as a sentence", () => {
    expect(read(stat(), "games")).toBe("21 games")
    expect(read(stat(), "matchesWon")).toBe("3 ganados, 4 perdidos")
    expect(read(stat(), "points")).toBe("9 puntos")
    expect(read(stat(), "position")).toBe("2° de 8")
  })

  it("minds the singular", () => {
    const one = stat({ gamesWon: 1, matchesWon: 1, matchesLost: 1, points: 1 })
    expect(read(one, "games")).toBe("1 game")
    expect(read(one, "matchesWon")).toBe("1 ganado, 1 perdido")
    expect(read(one, "points")).toBe("1 punto")
  })

  it("says when the place is a pair's", () => {
    expect(read(stat({ byPairs: true, playerCount: 4 }), "position")).toBe("2° de 4 parejas")
  })
})

describe("dates", () => {
  it("only says the year when it isn't this one", () => {
    const year = new Date().getFullYear()
    expect(shortDate(new Date(year, 8, 19).getTime())).toBe("19 sept")
    expect(shortDate(new Date(year - 1, 8, 19).getTime())).toBe(`19 sept ${year - 1}`)
  })

  it("the axis goes from days to months once it spans a year", () => {
    const days = [new Date(2026, 2, 4), new Date(2026, 5, 30)]
    const months = [new Date(2025, 2, 4), new Date(2026, 5, 30)]
    const axis = (dates: Date[]) => axisDates(dates.map((d) => stat({ date: d.getTime() })))
    expect(axis(days)).toEqual(["4 mar", "30 jun"])
    expect(axis(months).map((d) => d.replace(/\s+de\s+/, " "))).toEqual(["mar 2025", "jun 2026"])
    expect(axisDates([])).toEqual([])
  })
})
