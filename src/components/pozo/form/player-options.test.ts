import { describe, expect, it } from "vitest"

import { isChosen, playerOptions, typedPlayer } from "@/components/pozo/form/player-options"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { normalizeName, type PlayerRecord } from "@/lib/players"

function makePlayer(name: string, ownerId = "me"): PlayerRecord {
  return {
    id: `${ownerId}:${name}`,
    ownerId,
    name,
    nameLower: normalizeName(name),
    linkedUid: null,
    invitedEmail: null,
    invitedAt: null,
    createdAt: 0,
    updatedAt: 0,
  }
}

const PLAYERS = [
  "Ana Paz",
  "Mariana López",
  "Martín Gómez",
  "Martín Pérez",
  "Martina Díaz",
  "Tomás Martín",
].map((name) => makePlayer(name))

const pick = (name: string): PlayerSelection => ({ id: `me:${name}`, name })
const typed = (name: string): PlayerSelection => ({ id: null, name })

function results(query: string, extra: Partial<Parameters<typeof playerOptions>[0]> = {}) {
  const { sections } = playerOptions({
    players: PLAYERS,
    chosen: [],
    ownerId: "me",
    query,
    ...extra,
  })
  return sections.flatMap((s) =>
    s.options.map((o) => (o.create ? `+${o.player.name}` : o.player.name)),
  )
}

describe("what the players' search lists", () => {
  it("puts the best match first, whatever the case and the accents", () => {
    expect(results("MARTIN")).toEqual([
      "Martín Gómez",
      "Martín Pérez",
      "Martina Díaz",
      "Tomás Martín",
      "+MARTIN",
    ])
    expect(results("ana")[0]).toBe("Ana Paz")
  })

  it("prefers the ones who played last among equals", () => {
    const recentIds = new Set(["me:Martín Pérez", "me:Martina Díaz"])
    expect(results("martin", { recentIds }).slice(0, 3)).toEqual([
      "Martín Pérez",
      "Martín Gómez",
      "Martina Díaz",
    ])
  })

  it("offers the other Martín when the first one is in, but not Martina", () => {
    const one = [pick("Martín Gómez")]
    expect(results("martin", { chosen: one, multiple: true })[0]).toBe("Martín Pérez")
    const both = [...one, pick("Martín Pérez")]
    expect(results("martin", { chosen: both, multiple: true })[0]).toBe("Martín Gómez")
  })

  it("lists typed names too, and doesn't create one twice in the same pozo", () => {
    const chosen = [typed("Zoé")]
    expect(results("zoe", { chosen, multiple: true })).toEqual(["Zoé"])
    const players = [...PLAYERS, makePlayer("Zoraida")]
    expect(results("zo", { players, chosen, multiple: true })).toEqual(["Zoraida", "Zoé", "+zo"])
  })

  it("only takes a name as used when it is in the organizer's own roster", () => {
    const players = [...PLAYERS, makePlayer("Hugo", "another")]
    expect(results("hugo", { players })).toEqual(["Hugo", "+hugo"])
    expect(results("hugo", { players, ownerId: "another" })).toEqual(["Hugo"])
    // Once that Hugo plays, a second one would be a repeated name.
    const chosen: PlayerSelection[] = [{ id: "another:Hugo", name: "Hugo" }]
    expect(results("hugo", { players, chosen, multiple: true })).toEqual(["Hugo"])
  })

  it("lists the recent ones first and says how many are left out", () => {
    const players = Array.from({ length: 150 }, (_, i) => makePlayer(`Jugador ${i}`))
    const recentIds = new Set(["me:Jugador 9", "gone", "me:Jugador 3"])
    const { sections, hidden } = playerOptions({ players, recentIds, chosen: [], query: "" })
    expect(sections.map((s) => [s.title, s.options.length])).toEqual([
      ["Recientes", 2],
      ["Otros jugadores", 100],
    ])
    expect(sections[0].options.map((o) => o.player.name)).toEqual(["Jugador 9", "Jugador 3"])
    expect(hidden).toBe(48)
  })

  it("knows who a typed name is only when there is no doubt", () => {
    const who = (query: string, chosen: PlayerSelection[] = []) =>
      typedPlayer({ players: PLAYERS, chosen, multiple: true, ownerId: "me", query })
    expect(who(" ana paz ")).toEqual(pick("Ana Paz"))
    expect(who(" Zoe ")).toEqual(typed("Zoe"))
    expect(who("mart")).toBeNull()
    expect(who("  ")).toBeNull()
    expect(who("ana paz", [pick("Ana Paz")])).toBeNull()
    expect(who("zoe", [typed("Zoe")])).toBeNull()
  })

  it("doesn't take a typed name for another organizer's player", () => {
    const players = [...PLAYERS, makePlayer("Hugo", "another")]
    const who = (extra: Partial<Parameters<typeof typedPlayer>[0]> = {}) =>
      typedPlayer({ players, chosen: [], multiple: true, ownerId: "me", query: "hugo", ...extra })
    expect(who()).toEqual(typed("hugo"))
    expect(who({ players: [...players, makePlayer("Hugo")] })).toEqual(pick("Hugo"))
    expect(who({ chosen: [{ id: "another:Hugo", name: "Hugo" }] })).toBeNull()
    expect(who({ chosen: [typed("Hugo")] })).toBeNull()
  })

  it("never shows the name to create as chosen", () => {
    const create = { player: typed("Zoe"), linked: false, create: true }
    expect(isChosen(create, [typed("Zoe")])).toBe(false)
    expect(isChosen({ ...create, create: false }, [typed("Zoe")])).toBe(true)
  })
})
