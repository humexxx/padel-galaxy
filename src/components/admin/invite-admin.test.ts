import { beforeEach, describe, expect, it, vi } from "vitest"

import { inviteAdmin } from "@/components/admin/invite-admin"
import type { AdminInvite } from "@/lib/admin-invites"
import type { UserProfile } from "@/lib/user-profile"

const lib = vi.hoisted(() => ({
  findUserByEmail: vi.fn(),
  setUserRole: vi.fn(),
  findInvite: vi.fn(),
  createInvite: vi.fn(),
  deleteInvite: vi.fn(),
}))

vi.mock("@/lib/firebase", () => ({ db: {} }))
vi.mock("@/lib/user-profile", () => ({
  findUserByEmail: lib.findUserByEmail,
  setUserRole: lib.setUserRole,
}))
vi.mock("@/lib/admin-invites", () => ({
  findInvite: lib.findInvite,
  createInvite: lib.createInvite,
  deleteInvite: lib.deleteInvite,
}))

const ME = "owner"

function account(extra: Partial<UserProfile> = {}): Partial<UserProfile> {
  return {
    uid: "coach",
    email: "coach@example.com",
    displayName: "Lucas",
    role: "player",
    emailVerified: true,
    ...extra,
  }
}

const pending: Partial<AdminInvite> = { email: "coach@example.com" }

function expectNothingWritten() {
  expect(lib.setUserRole).not.toHaveBeenCalled()
  expect(lib.createInvite).not.toHaveBeenCalled()
  expect(lib.deleteInvite).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.resetAllMocks()
  lib.findUserByEmail.mockResolvedValue(null)
  lib.findInvite.mockResolvedValue(null)
})

describe("inviteAdmin", () => {
  it.each([
    ["  ", /Escribí el email/],
    ["no es un email", /no parece válido/],
  ])("asks for a real address without going to the server: %j", async (typed, reason) => {
    expect(await inviteAdmin(typed, ME)).toEqual({
      status: "rejected",
      reason: expect.stringMatching(reason),
    })
    expect(lib.findUserByEmail).not.toHaveBeenCalled()
    expectNothingWritten()
  })

  it.each([
    ["the user's own", account({ uid: ME, role: "superadmin" }), /tu propio email/],
    ["a superadmin's", account({ role: "superadmin" }), /Ya es superadmin/],
    ["an admin's", account({ role: "admin" }), /Ya es administrador/],
    ["an unverified account's", account({ emailVerified: false }), /no verificó su email/],
    ["an old account's, never marked", account({ emailVerified: undefined }), /no verificó/],
  ])("changes nothing when the address is %s", async (_, found, reason) => {
    lib.findUserByEmail.mockResolvedValue(found)
    expect(await inviteAdmin("coach@example.com", ME)).toEqual({
      status: "rejected",
      reason: expect.stringMatching(reason),
    })
    expectNothingWritten()
  })

  it("makes an existing account admin at once, and drops its leftover invitation", async () => {
    lib.findUserByEmail.mockResolvedValue(account())
    lib.findInvite.mockResolvedValue(pending)

    expect(await inviteAdmin(" coach@example.com ", ME)).toEqual({
      status: "promoted",
      name: "Lucas",
    })
    expect(lib.setUserRole).toHaveBeenCalledWith("coach", "admin")
    expect(lib.deleteInvite).toHaveBeenCalledWith("coach@example.com")
    expect(lib.createInvite).not.toHaveBeenCalled()
  })

  it("counts the promotion even if the leftover invitation can't be dropped", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    lib.findUserByEmail.mockResolvedValue(account())
    lib.findInvite.mockRejectedValue(new Error("offline"))
    expect(await inviteAdmin("coach@example.com", ME)).toMatchObject({ status: "promoted" })
  })

  it("invites whoever has no account, keeping the address as it was typed", async () => {
    expect(await inviteAdmin(" Coach@Example.com ", ME)).toEqual({
      status: "invited",
      email: "Coach@Example.com",
    })
    expect(lib.createInvite).toHaveBeenCalledWith({ email: "Coach@Example.com", invitedBy: ME })
  })

  it("doesn't write over a pending invitation", async () => {
    lib.findInvite.mockResolvedValue(pending)
    expect(await inviteAdmin("coach@example.com", ME)).toEqual({
      status: "rejected",
      reason: expect.stringMatching(/invitación pendiente/),
    })
    expectNothingWritten()
  })

  it("tells an invitation without its email from one that failed", async () => {
    lib.createInvite.mockRejectedValueOnce(new Error("invite-created-but-mail-failed"))
    expect(await inviteAdmin("coach@example.com", ME)).toMatchObject({ status: "mail-failed" })

    lib.createInvite.mockRejectedValueOnce(new Error("permission-denied"))
    await expect(inviteAdmin("coach@example.com", ME)).rejects.toThrow("permission-denied")
  })
})
