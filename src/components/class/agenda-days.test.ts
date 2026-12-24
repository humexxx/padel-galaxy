import { describe, expect, it } from "vitest"

import {
  agendaWeeks,
  classState,
  dayMarks,
  dayTitle,
  monthSteps,
  monthTitle,
  shortDay,
  shortMonth,
  shortWeekday,
  weeksBetween,
} from "@/components/class/agenda-days"
import { groupByDay, type ClassRecord } from "@/lib/classes"

const at = (day: string, time = "10:00") => new Date(`${day}T${time}:00`).getTime()

function makeClass(overrides: Partial<ClassRecord> = {}): ClassRecord {
  return {
    id: "c1",
    ownerId: "owner-1",
    startsAt: at("2026-12-23"),
    durationMin: 60,
    students: [{ id: "p1", name: "Ana" }],
    packageId: "c1",
    packageType: "individual",
    sessionIndex: 1,
    sessionCount: 1,
    status: "scheduled",
    location: null,
    notes: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

describe("weeksBetween", () => {
  it("takes whole weeks from Monday to Sunday, across the year", () => {
    const weeks = weeksBetween("2026-12-31", "2027-01-04")
    expect(weeks).toHaveLength(2)
    expect(weeks[0][0]).toBe("2026-12-28")
    expect(weeks[0][6]).toBe("2027-01-03")
    expect(weeks[1][0]).toBe("2027-01-04")
  })

  it("keeps a Sunday in the week that ends with it", () => {
    expect(weeksBetween("2026-12-27", "2026-12-27")).toEqual([
      [
        "2026-12-21",
        "2026-12-22",
        "2026-12-23",
        "2026-12-24",
        "2026-12-25",
        "2026-12-26",
        "2026-12-27",
      ],
    ])
  })
})

describe("agendaWeeks", () => {
  it("goes from the first class to the last one, with today's week in it", () => {
    const weeks = agendaWeeks(
      [makeClass({ startsAt: at("2027-01-05") }), makeClass({ startsAt: at("2027-01-20") })],
      "2026-12-23",
    )
    expect(weeks[0]).toContain("2026-12-23")
    expect(weeks.at(-1)).toContain("2027-01-20")
    expect(weeks).toHaveLength(5)
  })

  it("isn't stretched by a class with a broken date", () => {
    const weeks = agendaWeeks(
      [makeClass({ startsAt: 0 }), makeClass({ startsAt: at("2999-01-01") })],
      "2026-12-23",
    )
    expect(weeks).toHaveLength(1)
  })
})

describe("dayMarks", () => {
  it("counts what tapping the day shows: the list on screen first", () => {
    const taught = groupByDay([
      makeClass({ id: "a", startsAt: at("2026-12-23", "08:00") }),
      makeClass({ id: "b", startsAt: at("2026-12-22") }),
    ])
    const coming = [
      ...groupByDay([
        makeClass({ id: "c", startsAt: at("2026-12-23", "18:00") }),
        makeClass({ id: "d", startsAt: at("2026-12-23", "19:00") }),
      ]),
    ]
    expect([...dayMarks(coming, taught)].sort()).toEqual([
      ["2026-12-22", 1],
      ["2026-12-23", 2],
    ])
    expect(dayMarks(taught, coming).get("2026-12-23")).toBe(1)
  })

  it("has a free day of the list, with nothing on it", () => {
    const marks = dayMarks([{ key: "2026-12-23", ts: 0, classes: [] }], [])
    expect(marks.has("2026-12-23")).toBe(true)
    expect(marks.get("2026-12-23")).toBe(0)
  })
})

describe("classState", () => {
  const record = makeClass({ startsAt: at("2026-12-23", "10:00") })

  it("follows the clock while nobody has marked it", () => {
    expect(classState(record, at("2026-12-23", "09:59"))).toBe("upcoming")
    expect(classState(record, at("2026-12-23", "10:00"))).toBe("live")
    expect(classState(record, at("2026-12-23", "11:00"))).toBe("unmarked")
  })

  it("is what was marked, whatever the time", () => {
    const early = at("2026-12-20")
    expect(classState({ ...record, status: "done" }, early)).toBe("done")
    expect(classState({ ...record, status: "cancelled" }, early)).toBe("cancelled")
  })
})

describe("titles", () => {
  it("names a month, with its year only when it isn't this one", () => {
    expect(monthTitle("2026-12-01", "2026-12-23")).toBe("Diciembre")
    expect(monthTitle("2027-01-01", "2026-12-23")).toBe("Enero de 2027")
  })

  it("doesn't shorten March to what a Tuesday is", () => {
    expect(shortMonth("2027-01-01")).toBe("ene")
    expect(shortMonth("2027-03-01")).toBe("mzo")
    expect(shortWeekday("2027-03-02")).toBe("mar")
  })

  it("names a day", () => {
    expect(dayTitle("2026-12-23")).toBe("Miércoles 23 de diciembre")
    expect(shortDay("2026-12-23")).toBe("mié 23 dic")
  })
})

describe("monthSteps", () => {
  const list = (...days: string[]) => days.map((key) => ({ key, ts: 0, classes: [] }))

  it("goes to where the list of each month starts, skipping the empty ones", () => {
    const upcoming = list("2026-12-23", "2027-02-03", "2027-02-10")
    const past = list("2026-12-21", "2026-10-30", "2026-10-02")
    expect(monthSteps("2026-12-23", upcoming, past)).toEqual({
      previous: "2026-10-30",
      next: "2027-02-03",
    })
    expect(monthSteps("2026-10-30", past, upcoming)).toEqual({
      previous: undefined,
      next: "2026-12-21",
    })
  })
})
