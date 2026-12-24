import { beforeEach, describe, expect, it, vi } from "vitest"

const { onSnapshot } = vi.hoisted(() => ({ onSnapshot: vi.fn() }))
vi.mock("firebase/firestore", () => ({ onSnapshot }))

import { subscribeList } from "./storage-list"

const onData = vi.fn()

/** What Firestore reports: the list, where it is from, and how much of it changed. */
function report(list: string[], { fromCache = false, changes = list.length } = {}) {
  onSnapshot.mock.lastCall![2]({
    empty: list.length === 0,
    metadata: { fromCache },
    docs: list,
    docChanges: () => Array.from({ length: changes }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  subscribeList({} as never, (d) => d as unknown as string, onData)
})

describe("subscribeList", () => {
  it("tells an empty list nobody answered for from one that is empty", () => {
    report([], { fromCache: true })
    expect(onData).toHaveBeenLastCalledWith([], false)
    report([])
    expect(onData).toHaveBeenLastCalledWith([], true)
    expect(onData).toHaveBeenCalledTimes(2)
  })

  it("doesn't take what was at hand for the whole list", () => {
    report(["a"], { fromCache: true })
    expect(onData).toHaveBeenLastCalledWith(["a"], false)
    report(["a"], { changes: 0 })
    expect(onData).toHaveBeenLastCalledWith(["a"], true)
  })

  it("knows the list once it has seen it, also when it is emptied offline", () => {
    report(["a"])
    report([], { fromCache: true, changes: 1 })
    expect(onData).toHaveBeenLastCalledWith([], true)
  })

  it("says nothing when a write is only acknowledged", () => {
    report(["a"])
    report(["b"], { changes: 1 })
    expect(onData).toHaveBeenCalledTimes(2)
    report(["b"], { changes: 0 })
    report(["b"], { fromCache: true, changes: 0 })
    report(["b"], { changes: 0 })
    expect(onData).toHaveBeenCalledTimes(2)
  })
})
