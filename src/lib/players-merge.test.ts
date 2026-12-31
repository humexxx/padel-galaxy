import { beforeEach, describe, it, expect, vi } from "vitest"

const { store, writes, commit } = vi.hoisted(() => ({
  store: {} as Record<string, Record<string, Record<string, unknown>>>,
  writes: [] as { op: string; path: string; data?: Record<string, unknown> }[],
  commit: vi.fn(async () => {}),
}))

vi.mock("@/lib/firebase", () => ({ db: {} }))
vi.mock("firebase/firestore", async (importOriginal) => {
  const docs = (name: string) =>
    Object.entries(store[name] ?? {}).map(([id, data]) => ({ id, ref: `${name}/${id}`, data: () => data }))
  return {
    ...(await importOriginal<typeof import("firebase/firestore")>()),
    collection: (_: unknown, name: string) => name,
    doc: (_: unknown, name: string, id: string) => `${name}/${id}`,
    arrayUnion: (uid: string) => `+${uid}`,
    arrayRemove: (uid: string) => `-${uid}`,
    where: (_field: string, _op: string, ownerId: string) => ownerId,
    limit: () => null,
    query: (name: string, ownerId: string) => ({ name, ownerId }),
    getDocsFromServer: async (from: string | { name: string; ownerId: string }) => {
      const all =
        typeof from === "string" ? docs(from) : docs(from.name).filter((d) => d.data().ownerId === from.ownerId)
      return { docs: all, forEach: (read: (d: (typeof all)[number]) => void) => all.forEach(read) }
    },
    getDocFromServer: async (path: string) => {
      const [name, id] = path.split("/")
      return { data: () => store[name]?.[id] }
    },
    writeBatch: () => ({
      update: (path: string, data: Record<string, unknown>) => writes.push({ op: "update", path, data }),
      delete: (path: string) => writes.push({ op: "delete", path }),
      commit,
    }),
  }
})

import type { PlayerRecord } from "./players"
import { hasTwoAccounts, mergePlayerInPozo, mergePlayers, mergeStudents } from "./players-merge"
import type { Pozo } from "./pozo/types"

function makePlayer(overrides: Partial<PlayerRecord>): PlayerRecord {
  return {
    id: "p1",
    ownerId: "owner",
    name: "Jugador",
    nameLower: "jugador",
    linkedUid: null,
    invitedEmail: null,
    invitedAt: null,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }
}

function makePozo(overrides: Partial<Pozo>): Pozo {
  return {
    id: "pozo1",
    ownerId: "owner",
    name: "Pozo",
    createdAt: 1,
    status: "finished",
    config: {
      courts: 2,
      matchesPerPlayer: 7,
      totalDurationMin: 90,
      warmupMin: 5,
      algorithm: "balanced",
      allowRepeatPairs: false,
    },
    players: [],
    matches: [],
    currentRound: 0,
    totalRounds: 1,
    startedAt: null,
    warmupEndsAt: null,
    endsAt: null,
    finishedAt: null,
    ...overrides,
  }
}

const source = makePlayer({ id: "dup", name: "Juan P", nameLower: "juan p" })
const target = makePlayer({ id: "canon", name: "Juan", nameLower: "juan" })

describe("mergePlayerInPozo", () => {
  it("returns null when the pozo doesn't reference the source", () => {
    const pozo = makePozo({ players: [{ id: "otro", name: "Otro" }] })
    expect(mergePlayerInPozo(pozo, source, target)).toBeNull()
  })

  it("re-points the roster entry and every match pairing", () => {
    const pozo = makePozo({
      players: [
        { id: "dup", name: "Juan P" },
        { id: "x", name: "X" },
      ],
      matches: [
        {
          id: "m1",
          round: 0,
          court: 0,
          teamA: { playerA: "dup", playerB: "x" },
          teamB: { playerA: "y", playerB: "z" },
          gamesA: 6,
          gamesB: 3,
        },
      ],
    })
    const merged = mergePlayerInPozo(pozo, source, target)
    expect(merged?.players).toEqual([
      { id: "canon", name: "Juan" },
      { id: "x", name: "X" },
    ])
    expect(merged?.matches[0].teamA).toEqual({ playerA: "canon", playerB: "x" })
    expect(merged?.matches[0].teamB).toEqual({ playerA: "y", playerB: "z" })
    expect(merged?.matches[0].gamesA).toBe(6)
  })

  it("dedupes the roster when source and target are both in the pozo", () => {
    const pozo = makePozo({
      players: [
        { id: "dup", name: "Juan P" },
        { id: "canon", name: "Juan" },
      ],
    })
    const merged = mergePlayerInPozo(pozo, source, target)
    expect(merged?.players).toEqual([{ id: "canon", name: "Juan" }])
  })

  it("rewrites linkedUids: drops the source uid, adds the merged uid", () => {
    const linkedSource = makePlayer({ id: "dup", linkedUid: "uid-dup" })
    const unlinkedTarget = makePlayer({ id: "canon", name: "Juan" })
    const pozo = makePozo({
      players: [{ id: "dup", name: "Juan P" }],
      linkedUids: ["uid-dup", "uid-otro"],
    })
    const merged = mergePlayerInPozo(pozo, linkedSource, unlinkedTarget)
    // Target has no uid → the merged record keeps the source's uid.
    expect(merged?.linkedUids?.sort()).toEqual(["uid-dup", "uid-otro"])

    const linkedTarget = makePlayer({ id: "canon", linkedUid: "uid-canon" })
    const merged2 = mergePlayerInPozo(pozo, linkedSource, linkedTarget)
    expect(merged2?.linkedUids?.sort()).toEqual(["uid-canon", "uid-otro"])
  })

  it("populates linkedUids on legacy pozos that lacked the field", () => {
    const linkedTarget = makePlayer({ id: "canon", linkedUid: "uid-canon" })
    const pozo = makePozo({ players: [{ id: "dup", name: "Juan P" }] })
    delete pozo.linkedUids
    const merged = mergePlayerInPozo(pozo, source, linkedTarget)
    expect(merged?.linkedUids).toEqual(["uid-canon"])
  })
})

describe("mergePlayerInPozo, the rest of what a pozo keeps", () => {
  it("re-points the fixed pairs", () => {
    const pozo = makePozo({
      players: [
        { id: "dup", name: "Juan P" },
        { id: "x", name: "X" },
      ],
      teams: [{ playerA: "x", playerB: "dup" }],
    })
    expect(mergePlayerInPozo(pozo, source, target)?.teams).toEqual([{ playerA: "x", playerB: "canon" }])
  })

  it("moves the access of a closed account even where its player isn't", () => {
    const pozo = makePozo({ players: [{ id: "x", name: "X" }], linkedUids: ["old", "u-x"] })
    expect(mergePlayerInPozo(pozo, source, target, { keep: "new", closed: "old" })?.linkedUids).toEqual([
      "u-x",
      "new",
    ])
  })
})

describe("mergeStudents", () => {
  it("re-points the student, once", () => {
    const both = [
      { id: "dup", name: "Juan P" },
      { id: "canon", name: "Juan" },
    ]
    expect(mergeStudents(both, source, target)).toEqual([{ id: "canon", name: "Juan" }])
    expect(mergeStudents([both[1]], source, target)).toBeNull()
  })
})

describe("hasTwoAccounts", () => {
  it("only when both records are linked to DIFFERENT accounts", () => {
    const a = makePlayer({ id: "a", linkedUid: "u1" })
    const b = makePlayer({ id: "b", linkedUid: "u2" })
    const c = makePlayer({ id: "c", linkedUid: null })
    const a2 = makePlayer({ id: "a2", linkedUid: "u1" })
    expect(hasTwoAccounts(a, b)).toBe(true)
    expect(hasTwoAccounts(a, c)).toBe(false)
    expect(hasTwoAccounts(c, b)).toBe(false)
    expect(hasTwoAccounts(a, a2)).toBe(false)
  })
})

describe("mergePlayers with an account each", () => {
  const juan = makePlayer({ id: "juan", name: "Juan", linkedUid: "u-new", invitedEmail: "juan@new.com" })
  const juanP = makePlayer({ id: "juanp", name: "Juan P", linkedUid: "u-old", invitedEmail: "jp@old.com" })
  const of = (path: string) => writes.filter((w) => w.path === path).map((w) => w.data)

  beforeEach(() => {
    writes.length = 0
    commit.mockClear()
    store.players = {
      juan,
      juanp: juanP,
      self: makePlayer({ id: "self", ownerId: "u-old", linkedUid: "u-old" }),
      elsewhere: makePlayer({ id: "elsewhere", ownerId: "organizer-2", linkedUid: "u-old" }),
      before: makePlayer({ id: "before", linkedUid: "u-older", mergedInto: "juanp" }),
    }
    store.pozos = {
      p1: { ...makePozo({ id: "p1", groupId: "g1", players: [{ id: "juanp", name: "Juan P" }], linkedUids: ["u-old"] }) },
    }
    store.groups = { g1: { participantUids: ["u-old", "u-x"] }, g2: { participantUids: ["u-x"] } }
    store.classes = { c1: { students: [{ id: "juanp", name: "Juan P" }] } }
    store.users = {
      "u-new": { email: "juan@new.com", role: "player" },
      "u-old": { email: "jp@old.com", role: "player" },
    }
  })

  it("moves everything to the account kept, and marks the other one", async () => {
    await expect(mergePlayers(juanP, juan, "u-new")).resolves.toEqual({ pozosUpdated: 1 })
    expect(commit).toHaveBeenCalledOnce()
    expect(of("pozos/p1")).toEqual([{ players: [{ id: "juan", name: "Juan" }], linkedUids: ["u-new"] }])
    expect(of("groups/g1")).toEqual([{ participantUids: "-u-old" }, { participantUids: "+u-new" }])
    expect(of("groups/g2")).toEqual([])
    expect(of("classes/c1")).toEqual([expect.objectContaining({ students: [{ id: "juan", name: "Juan" }] })])
    const mark = { mergedInto: "juan", mergedEmail: "j•••@new.com" }
    expect(of("players/juanp")).toEqual([expect.objectContaining({ ...mark, linkedUid: "u-old" })])
    expect(of("players/self")).toEqual([expect.objectContaining(mark)])
    expect(of("players/elsewhere")).toEqual([expect.objectContaining(mark)])
    expect(of("players/before")).toEqual([expect.objectContaining(mark)])
    expect(writes.some((w) => w.op === "delete")).toBe(false)
  })

  it("can keep the duplicate's account", async () => {
    await mergePlayers(juanP, juan, "u-old")
    expect(of("players/juan")).toEqual([
      expect.objectContaining({ linkedUid: "u-old", invitedEmail: "jp@old.com" }),
    ])
    expect(of("players/juanp")).toEqual([
      expect.objectContaining({ linkedUid: "u-new", mergedInto: "juan", mergedEmail: "j•••@old.com" }),
    ])
    expect(of("pozos/p1")).toEqual([{ players: [{ id: "juan", name: "Juan" }] }])
  })

  it("brings along the pozos of every player of the closed account", async () => {
    store.pozos.p2 = { ...makePozo({ id: "p2", players: [{ id: "self", name: "JP" }], linkedUids: ["u-old"] }) }
    await expect(mergePlayers(juanP, juan, "u-new")).resolves.toEqual({ pozosUpdated: 2 })
    expect(of("pozos/p2")).toEqual([{ players: [{ id: "juan", name: "Juan" }], linkedUids: ["u-new"] }])
  })

  it("claims the invitations that were waiting for the closed account", async () => {
    store.players.waiting = makePlayer({ id: "waiting", invitedEmail: "jp@old.com", invitedAt: 5 })
    await mergePlayers(juanP, juan, "u-new")
    expect(of("players/waiting")).toEqual([
      expect.objectContaining({ linkedUid: "u-new", invitedAt: null }),
    ])
  })

  it("sends the accounts closed before to the one that works now", async () => {
    store.players.earlier = makePlayer({ id: "earlier", linkedUid: "u-0", mergedInto: "juan", mergedEmail: "j•••@new.com" })
    await mergePlayers(juanP, juan, "u-old")
    expect(of("players/earlier")).toEqual([
      expect.objectContaining({ mergedInto: "juan", mergedEmail: "j•••@old.com" }),
    ])
  })

  it("never leaves the player in the hands of the closed account", async () => {
    const own = { ...juan, ownerId: "u-new" }
    store.players.juan = own
    await mergePlayers(juanP, own, "u-old")
    expect(of("players/juan")).toEqual([expect.objectContaining({ mergedInto: "juanp", linkedUid: "u-new" })])
    expect(of("players/juanp")).toEqual([expect.objectContaining({ name: "Juan" })])
    // Past pozos keep the name they were played with, as when someone changes it.
    expect(of("pozos/p1")).toEqual([])
  })

  it("doesn't keep an account that was deleted, nor close one with pozos of its own", async () => {
    delete store.users["u-new"]
    await expect(mergePlayers(juanP, juan, "u-new")).rejects.toThrow("ya no existe")
    await expect(mergePlayers(juanP, juan, "u-old")).resolves.toBeDefined()
    store.pozos.p1.ownerId = "u-new"
    await expect(mergePlayers(juanP, juan, "u-old")).rejects.toThrow("organiza pozos")
  })

  it("refuses without a choice, an account that organizes, or two who played together", async () => {
    await expect(mergePlayers(juanP, juan)).rejects.toThrow("Volvé a elegir")
    store.users["u-old"].role = "admin"
    await expect(mergePlayers(juanP, juan, "u-new")).rejects.toThrow("organiza pozos")
    store.users["u-old"].role = "player"
    store.pozos.p1.players = [juan, juanP].map(({ id, name }) => ({ id, name }))
    await expect(mergePlayers(juanP, juan, "u-new")).rejects.toThrow("personas distintas")
    expect(commit).not.toHaveBeenCalled()
  })
})
