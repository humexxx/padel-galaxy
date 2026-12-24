import { describe, expect, it } from "vitest"

import { findPeople, inviteStatus } from "@/components/admin/people"
import type { AdminInvite } from "@/lib/admin-invites"
import type { UserProfile, UserRole } from "@/lib/user-profile"

const DAY = 86_400_000
const now = new Date(2026, 6, 15, 20, 30).getTime()

function person(displayName: string, role: UserRole, extra: Partial<UserProfile> = {}) {
  const email = `${displayName.split(" ")[0].toLowerCase()}@example.com`
  return {
    uid: email,
    email,
    emailVerified: true,
    displayName,
    preferredSide: "any",
    role,
    createdAt: now,
    updatedAt: now,
    ...extra,
  } satisfies UserProfile
}

function invite(email: string, invitedAt = now): AdminInvite {
  return { email, emailDisplay: email, invitedAt, invitedBy: "owner" }
}

const people = {
  admins: [
    person("Zoe Gil", "admin"),
    person("Ana Paz", "admin"),
    person("Martín Suárez", "superadmin"),
  ],
  invites: [invite("coach.suarez@example.com"), invite("otra@example.com")],
  users: [
    person("Vieja", "player", { createdAt: now - 90 * DAY }),
    person("Nueva Suárez", "player", { createdAt: now - DAY }),
  ],
}

const names = (list: UserProfile[]) => list.map((p) => p.displayName)

describe("findPeople", () => {
  it("lists the superadmins first, and the accounts from the newest", () => {
    const found = findPeople(people, "  ")
    expect(names(found.admins)).toEqual(["Martín Suárez", "Ana Paz", "Zoe Gil"])
    expect(names(found.users)).toEqual(["Nueva Suárez", "Vieja"])
    expect(found.invites).toHaveLength(2)
  })

  it("finds by name or email in the three lists, with or without accents", () => {
    const found = findPeople(people, "SUAREZ")
    expect(names(found.admins)).toEqual(["Martín Suárez"])
    expect(names(found.users)).toEqual(["Nueva Suárez"])
    expect(found.invites.map((i) => i.email)).toEqual(["coach.suarez@example.com"])

    expect(names(findPeople(people, "zoe@").admins)).toEqual(["Zoe Gil"])
  })

  it("copes with a profile that has no name", () => {
    const nameless = { ...person("Sin Nombre", "admin"), displayName: undefined } as never
    const admins = [nameless, person("Ana Paz", "admin")]
    expect(findPeople({ ...people, admins }, "").admins).toHaveLength(2)
    expect(findPeople({ ...people, admins }, "sin@example").admins).toEqual([nameless])
  })

  it("leaves the lists it was given as they were", () => {
    findPeople(people, "")
    expect(names(people.admins)[0]).toBe("Zoe Gil")
  })
})

describe("inviteStatus", () => {
  it.each([
    [0, "Invitación enviada hoy"],
    // Not 24 hours ago, but yesterday all the same.
    [21 / 24, "Invitación enviada ayer"],
    [12, "Invitación enviada hace 12 días"],
    [40, "Invitación enviada el 5 de junio"],
    [300, "Invitación enviada el 18 de septiembre"],
    [400, "Invitación enviada el 10 de junio de 2025"],
  ])("says when it was sent, %s days ago", (days, text) => {
    expect(inviteStatus(invite("a@example.com", now - days * DAY), undefined, now)).toBe(text)
  })

  it("says what is missing when the person already registered", () => {
    const account = person("Ana", "player", { emailVerified: false })
    expect(inviteStatus(invite(account.email), account, now)).toBe(
      "Ya se registró, falta que verifique su email",
    )
  })
})
