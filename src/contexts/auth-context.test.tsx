// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import * as React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const fb = vi.hoisted(() => ({
  onUser: (async () => {}) as (user: unknown) => Promise<void>,
  onProfile: (() => {}) as (profile: unknown) => void,
  ensureUserProfile: vi.fn(() => Promise.resolve()),
  needsWarmUp: false,
  warmUp: vi.fn(async () => true),
  auth: { currentUser: null as unknown },
  findInvite: vi.fn(async (): Promise<unknown> => null),
  signInWithPopup: vi.fn(),
}))

vi.mock("@/lib/firebase", () => ({ auth: fb.auth, db: {} }))
vi.mock("@/lib/admin-invites", () => ({ findInvite: fb.findInvite }))
vi.mock("@/lib/invites", () => ({ findInvitedPlayer: async () => null }))
vi.mock("@/lib/settings", () => ({ getAppSettings: async () => ({ signupsEnabled: false }) }))
vi.mock("@/lib/google-popup", () => ({
  googleNeedsWarmUp: () => fb.needsWarmUp,
  warmUpGoogle: fb.warmUp,
}))
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {
    setCustomParameters() {}
  },
  getAdditionalUserInfo: () => ({ isNewUser: true }),
  signInWithPopup: fb.signInWithPopup,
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

let signInWithGoogle: () => Promise<void>

function State() {
  const context = useAuth()
  React.useEffect(() => {
    signInWithGoogle = context.signInWithGoogle
  })
  const { user, loading, roleLoading, isAdmin, googleLoading } = context
  return <p>{JSON.stringify({ user: user?.uid ?? null, loading, roleLoading, isAdmin, googleLoading })}</p>
}

const state = () => JSON.parse(screen.getByText(/loading/).textContent!)
const userWith = (getIdTokenResult: () => Promise<unknown>) => {
  const user = { uid: "me", email: "caro@club.com", getIdTokenResult, delete: vi.fn(async () => {}) }
  fb.auth.currentUser = user
  return user
}
const offline = () => Promise.reject(new Error("auth/network-request-failed"))

beforeEach(() => {
  vi.clearAllMocks()
  fb.needsWarmUp = false
  render(<AuthProvider><State /></AuthProvider>)
})

const signedIn = () => userWith(() => Promise.resolve({ claims: {} }))

it("opens without a signal, and doesn't deny anything before knowing the role", async () => {
  await act(() => fb.onUser(userWith(offline)))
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

describe("the window for Google", () => {
  beforeEach(() => {
    cleanup()
    fb.needsWarmUp = true
    render(<AuthProvider><State /></AuthProvider>)
  })

  it("is made ready only for who isn't signed in", async () => {
    let done = (_ready: boolean) => {}
    fb.warmUp.mockReturnValueOnce(new Promise((resolve) => (done = resolve)))
    await act(() => fb.onUser(signedIn()))
    expect(fb.warmUp).not.toHaveBeenCalled()

    await act(() => fb.onUser(null))
    expect(fb.warmUp).toHaveBeenCalledOnce()
    expect(state()).toMatchObject({ loading: false, googleLoading: true })
    await act(async () => done(true))
    expect(state().googleLoading).toBe(false)
  })

  it("is tried again when the signal comes back, until it is ready", async () => {
    fb.warmUp.mockResolvedValueOnce(false)
    await act(() => fb.onUser(null))
    expect(state().googleLoading).toBe(false)
    for (let i = 0; i < 2; i++) await act(async () => void window.dispatchEvent(new Event("online")))
    expect(fb.warmUp).toHaveBeenCalledTimes(2)
  })
})

describe("a new account while sign-ups are closed", () => {
  const signUp = () =>
    act(async () => {
      const user = signedIn()
      fb.signInWithPopup.mockImplementation(async () => {
        void fb.onUser(user)
        return { user }
      })
      const result = await signInWithGoogle().then(() => "in", () => "refused")
      return { result, user }
    })

  it("leaves no profile behind when it is turned away", async () => {
    const { result, user } = await signUp()
    expect(result).toBe("refused")
    expect(user.delete).toHaveBeenCalledOnce()
    expect(fb.ensureUserProfile).not.toHaveBeenCalled()
  })

  it("gets its profile when it was invited", async () => {
    fb.findInvite.mockResolvedValueOnce({ email: "caro@club.com" })
    expect((await signUp()).result).toBe("in")
    expect(fb.ensureUserProfile).toHaveBeenCalledOnce()
  })
})
