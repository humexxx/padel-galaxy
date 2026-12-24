// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

type Auth = {
  user: { uid: string } | null
  isAdmin: boolean
  isSuperAdmin: boolean
  roleLoading: boolean
}

const state = vi.hoisted(() => ({
  auth: null as unknown,
  mine: null as unknown,
}))

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => state.auth }))
vi.mock("@/hooks/use-players", () => ({ useMyPlayer: () => state.mine }))
vi.mock("@/hooks/use-pozos", () => ({ usePozos: () => ({ pozos: [] }) }))

import { useNavItems } from "./use-nav-items"

function given(auth: Partial<Auth>, mine: { player: { id: string } | null; hydrated: boolean }) {
  state.auth = {
    user: { uid: "ana" },
    isAdmin: false,
    isSuperAdmin: false,
    roleLoading: false,
    ...auth,
  }
  state.mine = mine
}

const LOADING = { player: null, hydrated: false }
const NONE = { player: null, hydrated: true }

function open() {
  const { result, rerender, unmount } = renderHook(() => useNavItems(), { wrapper: MemoryRouter })
  return { labels: () => result.current.map((item) => item.label), rerender, unmount }
}

beforeEach(() => window.localStorage.clear())

describe("useNavItems", () => {
  it("starts with the destinations of the last visit while the role arrives", () => {
    given({ isAdmin: true, isSuperAdmin: true }, NONE)
    open().unmount()

    given({ roleLoading: true }, LOADING)
    expect(open().labels()).toEqual(["Pozos", "Clases", "Jugadores", "Historial", "Admin"])
  })

  it("keeps a player's own record in its place too", () => {
    given({}, { player: { id: "p1" }, hydrated: true })
    open().unmount()

    given({ roleLoading: true }, LOADING)
    expect(open().labels()).toEqual(["Pozos", "Jugador", "Historial"])
  })

  it("corrects itself when the role is no longer the same, and remembers that", () => {
    given({ isAdmin: true }, NONE)
    open().unmount()

    given({ roleLoading: true }, LOADING)
    const nav = open()
    given({ isAdmin: false }, NONE)
    nav.rerender()
    expect(nav.labels()).toEqual(["Pozos", "Historial"])
    nav.unmount()

    given({ roleLoading: true }, LOADING)
    expect(open().labels()).toEqual(["Pozos", "Historial"])
  })

  it("does not carry over from one account to another", () => {
    given({ isAdmin: true, isSuperAdmin: true }, NONE)
    open().unmount()

    given({ user: { uid: "beto" }, roleLoading: true }, LOADING)
    expect(open().labels()).toEqual(["Pozos", "Historial"])
  })
})
