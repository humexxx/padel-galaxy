import { describe, expect, it } from "vitest"

import {
  accountState,
  groupByLetter,
  searchRoster,
  similarPlayers,
  sortByName,
} from "./roster"
import { normalizeName, type PlayerRecord } from "@/lib/players"

function player(name: string, extra: Partial<PlayerRecord> = {}): PlayerRecord {
  return {
    id: name,
    ownerId: "owner-1",
    name,
    nameLower: normalizeName(name),
    linkedUid: null,
    invitedEmail: null,
    invitedAt: null,
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  }
}

const names = (players: PlayerRecord[]) => players.map((p) => p.name)

describe("accountState", () => {
  it("an account wins over the invitation that brought it", () => {
    expect(accountState({ linkedUid: "u1", invitedAt: 1 })).toBe("linked")
    expect(accountState({ linkedUid: null, invitedAt: 1 })).toBe("invited")
    expect(accountState({ linkedUid: null, invitedAt: null })).toBe("none")
  })
})

describe("sortByName", () => {
  it("puts accents where Spanish readers look for them", () => {
    const sorted = sortByName(["Zoe", "Álvaro", "ana", "Ángel", "Andrés"].map((n) => player(n)))
    expect(names(sorted)).toEqual(["Álvaro", "ana", "Andrés", "Ángel", "Zoe"])
  })

  it("counts instead of comparing digits one by one", () => {
    const sorted = sortByName(["Jugador 10", "Jugador 2", "Jugador 1"].map((n) => player(n)))
    expect(names(sorted)).toEqual(["Jugador 1", "Jugador 2", "Jugador 10"])
  })
})

describe("groupByLetter", () => {
  it("files accented names under their plain letter, and ñ under its own", () => {
    const sections = groupByLetter(
      ["Óscar", "Omar", "Ñato", "Nico", "nahuel", "Pía"].map((n) => player(n)),
    )
    expect(sections.map((s) => [s.letter, ...names(s.players)])).toEqual([
      ["N", "nahuel", "Nico"],
      ["Ñ", "Ñato"],
      ["O", "Omar", "Óscar"],
      ["P", "Pía"],
    ])
  })

  it("leaves numbers, symbols and emoji for the end, under #", () => {
    const sections = groupByLetter(
      ["Zoe", "2 de Mayo", "(sin nombre)", "🎾 Pelota", "Ana"].map((n) => player(n)),
    )
    expect(sections.map((s) => s.letter)).toEqual(["A", "Z", "#"])
    expect(sections[2].players).toHaveLength(3)
  })

  it("reads letters typed as two characters, as some phones do", () => {
    const decomposed = "A\u0301lvaro"
    expect(groupByLetter([player(decomposed), player("Ana")]).map((s) => s.letter)).toEqual(["A"])
    expect(groupByLetter([player("N\u0303ato")]).map((s) => s.letter)).toEqual(["Ñ"])
  })
})

describe("searchRoster", () => {
  const roster = ["Santiago Ruiz", "Ana López", "Juan Pérez", "Juana Paz"].map((n) => player(n))

  it("ignores accents and case", () => {
    expect(names(searchRoster(roster, "PEREZ"))).toEqual(["Juan Pérez"])
  })

  it("matches every word in any order", () => {
    expect(names(searchRoster(roster, "per ju"))).toEqual(["Juan Pérez"])
    expect(searchRoster(roster, "juan lopez")).toEqual([])
  })

  it("shows first the names that have a word starting that way", () => {
    const roster = ["Damiana", "Santiago", "Ana", "José Andrada"].map((n) => player(n))
    expect(names(searchRoster(roster, "an"))).toEqual(["Ana", "José Andrada", "Damiana", "Santiago"])
  })

  it("an empty search is everybody, in order", () => {
    expect(names(searchRoster(roster, "  "))).toEqual([
      "Ana López",
      "Juan Pérez",
      "Juana Paz",
      "Santiago Ruiz",
    ])
  })
})

describe("similarPlayers", () => {
  it("suggests the same first name first, then a shared surname", () => {
    const juan = player("Juan Pérez")
    const roster = ["Ana López", "Martín Pérez", "Juan P", "Juancho", "Jo"].map((n) => player(n))
    expect(names(similarPlayers(juan, [juan, ...roster]))).toEqual([
      "Juan P",
      "Juancho",
      "Martín Pérez",
    ])
  })

  it("doesn't call two people alike for an initial", () => {
    expect(similarPlayers(player("Juan P"), [player("Pedro P"), player("J")])).toEqual([])
  })
})
