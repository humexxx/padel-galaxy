import { describe, expect, it } from "vitest"

import {
  ANY_GROUP,
  buildHistory,
  dayLabel,
  filterHistory,
  foundLabel,
  groupByMonth,
  hasFilters,
  NO_FILTERS,
  NO_GROUP,
  placeOf,
  winnerLabel,
  winnersOf,
  type HistoryFilters,
} from "./history"
import type { Match, Pozo, PozoStatus } from "@/lib/pozo/types"

/** Wednesday, December 23rd at noon. */
const NOW = new Date(2026, 11, 23, 12).getTime()
const day = (year: number, month: number, date: number, hour = 20) =>
  new Date(year, month - 1, date, hour).getTime()

const GROUPS = [
  { id: "g1", name: "Martes noche" },
  { id: "g2", name: "Sábados" },
]

function match(
  round: number,
  a: [string, string],
  b: [string, string],
  score: [number, number] | null,
): Match {
  return {
    id: `${round}-${a[0]}`,
    round,
    court: 1,
    teamA: { playerA: a[0], playerB: a[1] },
    teamB: { playerA: b[0], playerB: b[1] },
    gamesA: score?.[0] ?? null,
    gamesB: score?.[1] ?? null,
  }
}

function pozo(name: string, patch: Partial<Pozo> & { roster?: string[] } = {}): Pozo {
  const { roster = ["Caro Sosa", "Juan Ruiz", "Lucía Gómez", "Martín Pérez"], ...rest } = patch
  const players = roster.map((player) => ({ id: player, name: player }))
  return {
    id: name,
    ownerId: "owner-1",
    name,
    createdAt: day(2026, 12, 16, 18),
    status: "finished" as PozoStatus,
    config: {
      courts: 1,
      matchesPerPlayer: 3,
      totalDurationMin: 90,
      warmupMin: 5,
      algorithm: "balanced",
      allowRepeatPairs: true,
    },
    players,
    // Caro wins it, then Juan, Lucía and Martín.
    matches: [
      match(1, ["Caro Sosa", "Juan Ruiz"], ["Lucía Gómez", "Martín Pérez"], [6, 0]),
      match(2, ["Caro Sosa", "Lucía Gómez"], ["Juan Ruiz", "Martín Pérez"], [6, 1]),
      match(3, ["Caro Sosa", "Martín Pérez"], ["Juan Ruiz", "Lucía Gómez"], [5, 4]),
    ],
    currentRound: 3,
    totalRounds: 3,
    startedAt: null,
    warmupEndsAt: null,
    endsAt: null,
    finishedAt: day(2026, 12, 16),
    ...rest,
  }
}

const names = (entries: { pozo: Pozo }[]) => entries.map((entry) => entry.pozo.name)
const filters = (patch: Partial<HistoryFilters>): HistoryFilters => ({ ...NO_FILTERS, ...patch })

describe("buildHistory", () => {
  it("keeps the finished ones, the last one played first", () => {
    const history = buildHistory(
      [
        pozo("viejo", { finishedAt: day(2026, 11, 3) }),
        pozo("en juego", { status: "playing", finishedAt: null }),
        pozo("nuevo", { finishedAt: day(2026, 12, 20) }),
        // Closed before the date was kept: it counts from when it was made.
        pozo("sin fecha", { finishedAt: null, createdAt: day(2026, 12, 1) }),
      ],
      GROUPS,
    )
    expect(names(history)).toEqual(["nuevo", "sin fecha", "viejo"])
  })

  it("knows the group's name, and does without one that is gone", () => {
    const history = buildHistory(
      [pozo("a", { groupId: "g1" }), pozo("b", { groupId: "deleted" }), pozo("c")],
      GROUPS,
    )
    expect(history.map((entry) => entry.groupName)).toEqual(["Martes noche", null, null])
  })
})

describe("filterHistory", () => {
  const history = buildHistory(
    [
      pozo("Pozo del jueves", { groupId: "g1", finishedAt: day(2026, 12, 17) }),
      pozo("Torneo", {
        groupId: "g2",
        finishedAt: day(2026, 10, 10),
        roster: Array.from({ length: 12 }, (_, i) => `Jugador ${i}`),
        matches: [],
      }),
      pozo("Suelto", {
        finishedAt: day(2025, 6, 1),
        roster: ["Ana", "Beto", "Caro Sosa", "Dani"],
        matches: [],
      }),
    ],
    GROUPS,
  )
  const find = (patch: Partial<HistoryFilters>, query = "") =>
    names(filterHistory(history, filters(patch), query, NOW))

  it("searches the pozo, its group and its players, whatever the accents", () => {
    expect(find({}, "jueves")).toEqual(["Pozo del jueves"])
    expect(find({}, "sabados")).toEqual(["Torneo"])
    expect(find({}, "LUCIA")).toEqual(["Pozo del jueves"])
    expect(find({}, "caro")).toEqual(["Pozo del jueves", "Suelto"])
    expect(find({}, "nadie")).toEqual([])
  })

  it("wants every word, in any order", () => {
    expect(find({}, "caro martes")).toEqual(["Pozo del jueves"])
    expect(find({}, "caro sábados")).toEqual([])
  })

  it("filters by period, counting back from now", () => {
    expect(find({ period: "30" })).toEqual(["Pozo del jueves"])
    expect(find({ period: "90" })).toEqual(["Pozo del jueves", "Torneo"])
    expect(find({ period: "365" })).toEqual(["Pozo del jueves", "Torneo"])
    expect(find({ period: "all" })).toHaveLength(3)
  })

  it("filters by group, and by having none", () => {
    expect(find({ groupId: "g2" })).toEqual(["Torneo"])
    expect(find({ groupId: NO_GROUP })).toEqual(["Suelto"])
    expect(find({ groupId: ANY_GROUP })).toHaveLength(3)
  })

  it("filters by how many played", () => {
    expect(find({ size: "lt8" })).toEqual(["Pozo del jueves", "Suelto"])
    expect(find({ size: "8" })).toEqual([])
    expect(find({ size: "gt8" })).toEqual(["Torneo"])
  })

  it("combines everything", () => {
    expect(find({ size: "lt8", period: "30", groupId: "g1" }, "lucia")).toEqual(["Pozo del jueves"])
    expect(find({ size: "lt8", period: "30", groupId: "g2" }, "lucia")).toEqual([])
  })

  it("knows when there is something to clear", () => {
    expect(hasFilters(NO_FILTERS)).toBe(false)
    expect(hasFilters(filters({ period: "30" }))).toBe(true)
    expect(hasFilters(filters({ groupId: NO_GROUP }))).toBe(true)
    expect(hasFilters(filters({ size: "8" }))).toBe(true)
  })
})

describe("dates", () => {
  it("titles each month, with the year once it is another one", () => {
    const history = buildHistory(
      [
        pozo("a", { finishedAt: day(2026, 12, 20) }),
        pozo("b", { finishedAt: day(2026, 12, 2) }),
        pozo("c", { finishedAt: day(2026, 1, 31) }),
        pozo("d", { finishedAt: day(2025, 12, 31, 23) }),
        pozo("e", { finishedAt: day(2025, 1, 5) }),
      ],
      GROUPS,
    )
    const months = groupByMonth(history, NOW)
    expect(months.map((month) => month.title)).toEqual([
      "Diciembre",
      "Enero",
      "Diciembre 2025",
      "Enero 2025",
    ])
    expect(names(months[0].entries)).toEqual(["a", "b"])
  })

  it("says Hoy and Ayer by the calendar, not by hours", () => {
    expect(dayLabel(day(2026, 12, 23, 0), NOW)).toBe("Hoy")
    expect(dayLabel(day(2026, 12, 22, 23), NOW)).toBe("Ayer")
    expect(dayLabel(day(2026, 12, 22, 8), NOW)).toBe("Ayer")
    expect(dayLabel(day(2026, 12, 21, 23), NOW)).toMatch(/^lun\.? 21$/)
    // The day before the 1st is in another month, and in another year.
    expect(dayLabel(day(2025, 12, 31, 23), day(2026, 1, 1, 9))).toBe("Ayer")
  })
})

describe("winner", () => {
  it("is whoever tops the table by games, the podium's", () => {
    expect(winnersOf(pozo("a"))).toEqual(["Caro Sosa"])
    expect(winnerLabel(pozo("a"))).toBe("Ganó Caro Sosa")
  })

  it("is both of them when they play in pairs", () => {
    const parejas = pozo("a", {
      config: { ...pozo("x").config, format: "parejas" },
      teams: [
        { playerA: "Lucía Gómez", playerB: "Martín Pérez" },
        { playerA: "Caro Sosa", playerB: "Juan Ruiz" },
      ],
      matches: [match(1, ["Lucía Gómez", "Martín Pérez"], ["Caro Sosa", "Juan Ruiz"], [6, 3])],
    })
    expect(winnersOf(parejas)).toEqual(["Lucía Gómez", "Martín Pérez"])
    expect(winnerLabel(parejas)).toBe("Ganaron Lucía Gómez y Martín Pérez")
    expect(winnerLabel(parejas, "Martín Pérez")).toBe("Ganaste con Lucía Gómez")
    expect(placeOf(parejas, "Juan Ruiz")).toBe(2)
  })

  it("is told in second person to whoever won it", () => {
    expect(winnerLabel(pozo("a"), "Caro Sosa")).toBe("Ganaste")
    expect(winnerLabel(pozo("a"), "Juan Ruiz")).toBe("Ganó Caro Sosa")
  })

  it("everyone else has a place, as long as they played", () => {
    expect(placeOf(pozo("a"), "Caro Sosa")).toBe(1)
    expect(placeOf(pozo("a"), "Martín Pérez")).toBe(4)
    expect(placeOf(pozo("a"), "someone else")).toBeNull()
  })

  it("is nobody when it was closed without a result", () => {
    const empty = pozo("a", {
      matches: [match(1, ["Caro Sosa", "Juan Ruiz"], ["Lucía Gómez", "Martín Pérez"], null)],
    })
    expect(winnersOf(empty)).toBeNull()
    expect(placeOf(empty, "Caro Sosa")).toBeNull()
    expect(winnerLabel(empty)).toBe("Sin resultados")
  })
})

describe("foundLabel", () => {
  const [entry] = buildHistory([pozo("Pozo del jueves", { groupId: "g1" })], GROUPS)

  it("says nothing when the row already shows what was typed", () => {
    expect(foundLabel(entry, "")).toBeNull()
    expect(foundLabel(entry, "jueves")).toBeNull()
    expect(foundLabel(entry, "martes")).toBeNull()
    expect(foundLabel(entry, "caro")).toBeNull()
  })

  it("names the player the search found, and where they finished", () => {
    expect(foundLabel(entry, "lucia")).toBe("Lucía Gómez, 3° puesto")
    expect(foundLabel(entry, "martes perez")).toBe("Martín Pérez, 4° puesto")
  })

  it("prefers the player that matches more of what was typed", () => {
    const [two] = buildHistory(
      [pozo("a", { roster: ["Caro Sosa", "Juan Ruiz", "Juan Paz", "Martín"], matches: [] })],
      GROUPS,
    )
    expect(foundLabel(two, "juan paz")).toBe("Juan Paz")
  })

  it("keeps it to one line when several match", () => {
    const [many] = buildHistory(
      [pozo("a", { roster: ["Juan A", "Juan B", "Juan C", "Juan D"], matches: [] })],
      GROUPS,
    )
    expect(foundLabel(many, "juan")).toBe("Juan A · Juan B y 2 más")
  })
})
