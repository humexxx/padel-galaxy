// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"

const fb = vi.hoisted(() => ({
  onUser: (async () => {}) as (user: unknown) => Promise<void>,
  onProfile: (() => {}) as (profile: unknown) => void,
  ensureUserProfile: vi.fn(() => Promise.resolve()),
  needsWarmUp: false,
  warmUp: vi.fn(),
}))

vi.mock("@/lib/firebase", () => ({ auth: {}, db: {} }))
vi.mock("@/lib/google-popup", () => ({
  googleNeedsWarmUp: () => fb.needsWarmUp,
  warmUpGoogle: fb.warmUp,
}))
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {},
  onIdTokenChanged: (_auth: unknown, next: typeof fb.onUser) => {
    fb.onUser = next
    return () => {}
  },
}))
vi.mock("@/lib/user-profile", () => ({
  ensureUserProfile: fb.ensureUserProfile,
  subscribeUserProfile: (_uid: string, next: typeof fb.onProfile) => {
    fb.onProfile = next
    return () => {}
  },
}))

import { AuthProvider, useAuth } from "./auth-context"

function State() {
  const { user, loading, roleLoading, isAdmin, googleLoading } = useAuth()
  return <p>{JSON.stringify({ user: user?.uid ?? null, loading, roleLoading, isAdmin, googleLoading })}</p>
}

const state = () => JSON.parse(screen.getByText(/loading/).textContent!)
const userWith = (getIdTokenResult: () => Promise<unknown>) => ({ uid: "me", getIdTokenResult })
const offline = () => Promise.reject(new Error("auth/network-request-failed"))

beforeEach(() => {
  vi.clearAllMocks()
  fb.needsWarmUp = false
  render(<AuthProvider><State /></AuthProvider>)
})

it("opens without a signal, and doesn't take an admin for someone who isn't", async () => {
  await act(() => fb.onUser(userWith(offline)))
  act(() => fb.onProfile(null))
  expect(state()).toMatchObject({ user: "me", loading: false, roleLoading: true, isAdmin: false })
  expect(fb.ensureUserProfile).not.toHaveBeenCalled()

  await act(() => fb.onUser(userWith(() => Promise.resolve({ claims: { admin: true } }))))
  expect(state()).toMatchObject({ roleLoading: false, isAdmin: true })
  expect(fb.ensureUserProfile).toHaveBeenCalledOnce()
})

it("goes by the profile when the token can't be read", async () => {
  await act(() => fb.onUser(userWith(offline)))
  act(() => fb.onProfile({ role: "admin" }))
  expect(state()).toMatchObject({ roleLoading: false, isAdmin: true })
})

it("gets Google's window ready only for who isn't signed in", async () => {
  let ready = () => {}
  fb.warmUp.mockReturnValue(new Promise<void>((resolve) => (ready = resolve)))
  fb.needsWarmUp = true
  cleanup()
  render(<AuthProvider><State /></AuthProvider>)
  await act(() => fb.onUser(userWith(() => Promise.resolve({ claims: {} }))))
  expect(fb.warmUp).not.toHaveBeenCalled()

  await act(() => fb.onUser(null))
  expect(fb.warmUp).toHaveBeenCalledOnce()
  expect(state()).toMatchObject({ loading: false, googleLoading: true })
  await act(async () => ready())
  expect(state().googleLoading).toBe(false)
})
