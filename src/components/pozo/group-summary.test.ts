import { describe, expect, it } from "vitest"

import { DEFAULT_CONFIG, beginPlay, createPozo, startPozo } from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"

import { spokenDate, summarizeGroups, summaryLabel } from "./group-summary"

const NOW = new Date(2026, 11, 23, 20).getTime()
const daysAgo = (days: number) => new Date(2026, 11, 23 - days, 21).getTime()
const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }))

function pozo(groupId?: string, change: (p: Pozo) => Pozo = (p) => p): Pozo {
  return change(createPozo({ name: "P", ownerId: "o", groupId, players, config: DEFAULT_CONFIG }))
}
const finished = (at: number) => (p: Pozo): Pozo => ({ ...p, status: "finished", finishedAt: at })

describe("summarizeGroups", () => {
  it("counts each group's pozos and keeps the last one played", () => {
    const summaries = summarizeGroups(
      [
        pozo("a", finished(daysAgo(20))),
        pozo("a", finished(daysAgo(7))),
        pozo("a"),
        pozo("b"),
        pozo(undefined, finished(daysAgo(1))),
      ],
      NOW,
    )
    expect(summaries.get("a")).toEqual({ count: 3, playing: false, lastAt: daysAgo(7) })
    expect(summaries.get("b")).toEqual({ count: 1, playing: false, lastAt: null })
    expect(summaries.size).toBe(2)
  })

  it("knows when someone is on court, but not for a pozo left open days ago", () => {
    const start = (at: number) => (p: Pozo) => beginPlay(startPozo(p, at), at)
    const summaries = summarizeGroups(
      [pozo("now", start(NOW - 60_000)), pozo("old", start(daysAgo(5)))],
      NOW,
    )
    expect(summaries.get("now")?.playing).toBe(true)
    expect(summaries.get("old")?.playing).toBe(false)
  })
})

describe("spokenDate", () => {
  it("says a date the way people do", () => {
    expect(spokenDate(NOW - 60_000, NOW)).toBe("hoy")
    expect(spokenDate(daysAgo(1), NOW)).toBe("ayer")
    expect(spokenDate(daysAgo(3), NOW)).toBe("el domingo")
    expect(spokenDate(daysAgo(7), NOW)).toBe("el 16 de diciembre")
    expect(spokenDate(daysAgo(7), NOW, "short")).toBe("el 16 dic")
  })

  it("only says the year when the date alone would be taken for a recent one", () => {
    const january = new Date(2027, 0, 5).getTime()
    expect(spokenDate(daysAgo(7), january)).toBe("el 16 de diciembre")
    expect(spokenDate(new Date(2025, 10, 4).getTime(), NOW)).toBe("el 4 de noviembre de 2025")
  })
})

describe("summaryLabel", () => {
  const summary = { count: 6, playing: false, lastAt: daysAgo(14) }

  it("says how many and when the last one was", () => {
    expect(summaryLabel(summary, NOW, false)).toBe("6 pozos · último el 9 dic")
    expect(summaryLabel({ ...summary, playing: true }, NOW, false)).toBe("6 pozos · en juego ahora")
    expect(summaryLabel({ count: 1, playing: false, lastAt: null }, NOW, false)).toBe("1 pozo")
    expect(summaryLabel(undefined, NOW, false)).toBe("Sin pozos todavía")
  })

  it("doesn't pass off an organizer's own pozos as all of the group's", () => {
    expect(summaryLabel(summary, NOW, true)).toBe("6 pozos tuyos · último el 9 dic")
    expect(summaryLabel({ ...summary, count: 1 }, NOW, true)).toMatch(/^1 pozo tuyo ·/)
    expect(summaryLabel(undefined, NOW, true)).toBe("Sin pozos tuyos")
  })
})
