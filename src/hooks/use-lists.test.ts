// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth, onSnapshot } = vi.hoisted(() => ({
  auth: { user: { uid: "me" }, isAdmin: true, isSuperAdmin: false },
  onSnapshot: vi.fn(),
}))
vi.mock("@/contexts/auth-context", () => ({ useAuth: () => auth }))
vi.mock("@/lib/firebase", () => ({ db: {} }))
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<typeof import("firebase/firestore")>()),
  collection: () => ({}),
  query: () => ({}),
  orderBy: () => ({}),
  where: () => ({}),
  onSnapshot,
}))

import { useClasses } from "./use-classes"
import { useGroups } from "./use-groups"
import { usePlayers } from "./use-players"
import { usePozos } from "./use-pozos"

/** The server, or the phone's own memory, answers the hook's nth query. */
function answer(nth: number, docs: object[], fromCache = false) {
  act(() =>
    onSnapshot.mock.calls[nth][2]({
      empty: docs.length === 0,
      metadata: { fromCache },
      docs: docs.map((d) => ({ data: () => d })),
      docChanges: () => docs,
    }),
  )
}
const fail = (nth: number) => act(() => onSnapshot.mock.calls[nth][3](new Error("denied")))

beforeEach(() => {
  onSnapshot.mockReset().mockReturnValue(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe.each([
  ["useClasses", useClasses, "classes"],
  ["usePlayers", usePlayers, "players"],
  ["useGroups", useGroups, "groups"],
])("%s", (_, useList, key) => {
  const list = (value: object) => (value as Record<string, unknown[]>)[key]

  it("has nothing only when the server says so", () => {
    const { result } = renderHook(() => useList())
    expect(result.current).toMatchObject({ hydrated: false, unavailable: false })
    answer(0, [], true)
    expect(result.current).toMatchObject({ hydrated: true, unavailable: true })
    answer(0, [])
    expect(result.current).toMatchObject({ hydrated: true, unavailable: false })
  })

  it("stops loading on an error, and keeps what it had", () => {
    const { result } = renderHook(() => useList())
    fail(0)
    expect(result.current).toMatchObject({ hydrated: true, unavailable: true })
    answer(0, [{ id: "a" }])
    fail(0)
    expect(list(result.current)).toHaveLength(1)
    expect(result.current.unavailable).toBe(false)
  })
})

describe("usePozos", () => {
  it("needs both of its queries answered to say there are none", () => {
    const { result } = renderHook(() => usePozos())
    answer(0, [])
    expect(result.current).toMatchObject({ hydrated: false, unavailable: false })
    answer(1, [], true)
    expect(result.current).toMatchObject({ hydrated: true, unavailable: true })
    answer(1, [])
    expect(result.current.unavailable).toBe(false)
    fail(1)
    expect(result.current.unavailable).toBe(true)
  })

  it("doesn't render again when a write is only acknowledged", () => {
    let renders = 0
    renderHook(() => {
      renders++
      return usePozos()
    })
    answer(0, [])
    answer(1, [])
    const before = renders
    answer(0, [])
    answer(1, [])
    expect(renders).toBe(before)
  })
})
