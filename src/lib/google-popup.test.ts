// @vitest-environment jsdom
import { initializeApp } from "firebase/app"
import { inMemoryPersistence, initializeAuth } from "firebase/auth"
import { afterEach, describe, expect, it, vi } from "vitest"

// The tests get Firebase's build for servers, which has no windows to open.
vi.mock("firebase/auth", () => import("../../node_modules/@firebase/auth/dist/esm/index.js"))

import { googleNeedsWarmUp, googlePopupResolver, warmUpGoogle } from "./google-popup"

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"

const googleScripts = () => document.querySelectorAll('script[src*="apis.google.com"]').length

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe("on an iPhone", () => {
  it("says who is signed in without Google's code, and loads it when asked", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE)
    const app = initializeApp({ apiKey: "k", authDomain: "x.firebaseapp.com" }, "iphone")
    const auth = initializeAuth(app, {
      persistence: inMemoryPersistence,
      popupRedirectResolver: googlePopupResolver,
    })
    expect(googleNeedsWarmUp()).toBe(true)

    await auth.authStateReady()
    expect(googleScripts()).toBe(0)

    vi.useFakeTimers()
    const warm = warmUpGoogle(auth)
    await vi.advanceTimersByTimeAsync(100)
    expect(googleScripts()).toBe(1)
    await vi.advanceTimersByTimeAsync(5_000)
    await expect(warm).resolves.toBeUndefined()
  })
})

it("has nothing to warm up where windows open after a wait", () => {
  expect(googleNeedsWarmUp()).toBe(false)
})
