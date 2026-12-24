import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const code = readFileSync("public/sw.js", "utf8")

let stored: string | null
let fetchPage: () => Promise<Response>
let onFetch: (event: unknown) => void

/** Opens the app, and tells what it showed. */
async function open() {
  let answer: Promise<Response> | undefined
  onFetch({
    request: { method: "GET", mode: "navigate", url: "https://app.test/pozos" },
    respondWith: (response: Promise<Response>) => (answer = response),
    waitUntil: () => {},
  })
  return (await answer!).text()
}

beforeEach(() => {
  vi.useFakeTimers()
  stored = "the last one"
  const cache = { put: async (_: string, r: Response) => void (stored = await r.text()) }
  const self = {
    location: { origin: "https://app.test" },
    addEventListener: (type: string, listener: typeof onFetch) => {
      if (type === "fetch") onFetch = listener
    },
  }
  const caches = {
    match: async () => (stored === null ? undefined : new Response(stored)),
    open: async () => cache,
  }
  new Function("self", "caches", "fetch", code)(self, caches, () => fetchPage())
})
afterEach(() => {
  vi.useRealTimers()
})

describe("opening the app", () => {
  it("shows the newest version, and keeps it", async () => {
    fetchPage = async () => new Response("a new one")
    expect(await open()).toBe("a new one")
    await vi.advanceTimersByTimeAsync(0)
    expect(stored).toBe("a new one")
  })

  it("doesn't wait more than three seconds, and keeps what arrives later", async () => {
    fetchPage = () =>
      new Promise((resolve) => setTimeout(() => resolve(new Response("a new one")), 20_000))
    const shown = open()
    await vi.advanceTimersByTimeAsync(3_000)
    expect(await shown).toBe("the last one")
    await vi.advanceTimersByTimeAsync(20_000)
    expect(stored).toBe("a new one")
  })

  it("works without a signal", async () => {
    fetchPage = async () => {
      throw new TypeError("Failed to fetch")
    }
    expect(await open()).toBe("the last one")
  })

  it("waits as long as it takes the first time", async () => {
    stored = null
    fetchPage = () =>
      new Promise((resolve) => setTimeout(() => resolve(new Response("a new one")), 20_000))
    const shown = open()
    await vi.advanceTimersByTimeAsync(20_000)
    expect(await shown).toBe("a new one")
  })

  it("doesn't keep an error page", async () => {
    fetchPage = async () => new Response("broken", { status: 500 })
    await open()
    await vi.advanceTimersByTimeAsync(0)
    expect(stored).toBe("the last one")
  })
})
