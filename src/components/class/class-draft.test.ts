import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  clashingClass,
  draftOf,
  draftProblems,
  hasChanged,
  newDraft,
  withPackage,
  withSelectedDates,
  withStudentCount,
} from "@/components/class/class-draft"
import type { ClassRecord } from "@/lib/classes"

const ANA = { id: "p1", name: "Ana" }
const BRUNO = { id: "p2", name: "Bruno" }
const NOBODY = { id: null, name: "" }

const DAYS = [
  { date: "2026-12-28", time: "10:00" },
  { date: "2026-12-30", time: "11:00" },
  { date: "2027-01-04", time: "12:00" },
]

function makeClass(overrides: Partial<ClassRecord> = {}): ClassRecord {
  return {
    id: "c1",
    ownerId: "owner-1",
    startsAt: new Date("2026-12-28T10:00:00").getTime(),
    durationMin: 60,
    students: [ANA],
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

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-23T12:20:00") })
})
afterEach(() => {
  vi.useRealTimers()
})

describe("withStudentCount", () => {
  it("keeps whoever is chosen when places are added, and drops the last ones", () => {
    expect(withStudentCount([ANA], 3)).toEqual([ANA, NOBODY, NOBODY])
    expect(withStudentCount([ANA, BRUNO, NOBODY], 1)).toEqual([ANA])
  })
})

describe("withPackage", () => {
  it("keeps the earliest days when the package gets smaller", () => {
    const draft = { ...newDraft(), packageType: "pack3" as const, days: DAYS }
    expect(withPackage(draft, "individual").days).toEqual([DAYS[0]])
    expect(withPackage(draft, "pack5").days).toEqual(DAYS)
  })
})

describe("withSelectedDates", () => {
  it("suggests the next full hour for the first day, and its time for the rest", () => {
    const first = withSelectedDates([], ["2026-12-30"], 3)
    expect(first).toEqual([{ date: "2026-12-30", time: "13:00" }])
    expect(
      withSelectedDates([{ date: "2026-12-30", time: "09:30" }], ["2026-12-30", "2026-12-28"], 3),
    ).toEqual([
      { date: "2026-12-28", time: "09:30" },
      { date: "2026-12-30", time: "09:30" },
    ])
  })

  it("suggests 9 in the morning late at night", () => {
    vi.setSystemTime(new Date("2026-12-23T23:40:00"))
    expect(withSelectedDates([], ["2026-12-30"], 1)).toEqual([
      { date: "2026-12-30", time: "09:00" },
    ])
  })

  it("lets go of a day that is tapped again", () => {
    expect(withSelectedDates(DAYS, ["2026-12-28", "2027-01-04"], 3)).toEqual([DAYS[0], DAYS[2]])
  })

  it("refuses another day once the package is full", () => {
    expect(withSelectedDates(DAYS, [...DAYS.map((d) => d.date), "2027-01-06"], 3)).toBeNull()
  })

  it("moves a class on its own, and keeps its time", () => {
    expect(withSelectedDates([DAYS[0]], ["2026-12-28", "2027-01-06"], 1)).toEqual([
      { date: "2027-01-06", time: "10:00" },
    ])
  })

  it("goes back to the last time once no day is marked", () => {
    expect(withSelectedDates([], ["2027-01-06"], 1, "17:00")).toEqual([
      { date: "2027-01-06", time: "17:00" },
    ])
  })
})

describe("draftProblems", () => {
  it("lists what is missing in the order of the form", () => {
    expect(draftProblems({ students: [ANA, NOBODY], days: [] }, 3)).toEqual([
      { field: "students", index: 1, message: "Elegí un alumno" },
      { field: "days", message: "Marcá 3 días" },
    ])
    expect(draftProblems({ students: [ANA], days: [] }, 1)[0].message).toBe("Marcá el día")
    expect(draftProblems({ students: [ANA], days: DAYS.slice(0, 2) }, 3)[0].message).toBe(
      "Falta marcar 1 día",
    )
    expect(draftProblems({ students: [ANA], days: DAYS }, 3)).toEqual([])
  })

  it("catches the same name twice, however it is written", () => {
    const students = [
      { id: "p1", name: "José" },
      { id: null, name: " jose " },
    ]
    expect(draftProblems({ students, days: DAYS }, 3)).toEqual([
      { field: "students", index: 1, message: "jose ya está en la clase" },
    ])
  })
})

describe("clashingClass", () => {
  const day = { date: "2026-12-28", time: "10:30" }

  it("finds the class that is on at that time", () => {
    const taken = makeClass()
    expect(clashingClass(day, [taken])).toBe(taken)
  })

  it("doesn't mind one that ends when the other starts", () => {
    expect(clashingClass({ ...day, time: "11:00" }, [makeClass()])).toBeUndefined()
    expect(clashingClass({ ...day, time: "09:00" }, [makeClass()])).toBeUndefined()
  })

  it("leaves out cancelled classes and the one being edited", () => {
    const own = makeClass()
    expect(clashingClass(day, [makeClass({ status: "cancelled" })])).toBeUndefined()
    expect(clashingClass(day, [own], own)).toBeUndefined()
  })
})

describe("hasChanged", () => {
  it("is about what was filled in, not about how many places there are", () => {
    const fresh = newDraft()
    expect(hasChanged({ ...fresh, students: [NOBODY, NOBODY], packageType: "pack5" }, fresh)).toBe(
      false,
    )
    expect(hasChanged({ ...fresh, students: [ANA] }, fresh)).toBe(true)
    expect(hasChanged({ ...fresh, notes: "Volea" }, fresh)).toBe(true)
  })

  it("compares with the class being edited", () => {
    const draft = draftOf(makeClass({ notes: "Volea" }))
    expect(hasChanged({ ...draft }, draft)).toBe(false)
    expect(hasChanged({ ...draft, days: [{ ...draft.days[0], time: "11:00" }] }, draft)).toBe(true)
  })
})
