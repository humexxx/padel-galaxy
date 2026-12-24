import { spokenDate } from "@/components/pozo/group-summary"
import type { AdminInvite } from "@/lib/admin-invites"
import { normalizeName } from "@/lib/players"
import type { UserProfile } from "@/lib/user-profile"

export type People = {
  admins: UserProfile[]
  invites: AdminInvite[]
  users: UserProfile[]
}

export function personName(person: Pick<UserProfile, "displayName" | "email">): string {
  return person.displayName || person.email
}

/** Whoever has what was typed in their name or email, with each list in the
 *  order it is read. Everyone, when nothing was typed. */
export function findPeople({ admins, invites, users }: People, search: string): People {
  const query = normalizeName(search)
  // People write their own profile, and nothing makes them include a name.
  const matches = (...texts: (string | undefined)[]) =>
    texts.some((text) => normalizeName(text ?? "").includes(query))
  return {
    admins: admins.filter((p) => matches(p.displayName, p.email)).sort(byRoleThenName),
    invites: invites.filter((i) => matches(i.email)),
    // The person who just registered is the one most likely to be looked for.
    users: users
      .filter((p) => matches(p.displayName, p.email))
      .sort((a, b) => b.createdAt - a.createdAt),
  }
}

function byRoleThenName(a: UserProfile, b: UserProfile): number {
  if (a.role !== b.role) return a.role === "superadmin" ? -1 : 1
  return personName(a).localeCompare(personName(b), "es")
}

/**
 * Why an invitation is still pending. Someone who signed up with a password
 * only gets the role once their email is verified, and until then nothing
 * else on the page would explain the wait.
 */
export function inviteStatus(
  invite: AdminInvite,
  account: UserProfile | undefined,
  now: number = Date.now(),
): string {
  if (account && account.emailVerified !== true) {
    return "Ya se registró, falta que verifique su email"
  }
  if (!invite.invitedAt) return "Invitación enviada"
  return `Invitación enviada ${daysAgo(invite.invitedAt, now)}`
}

function daysAgo(ts: number, now: number): string {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0)
  const days = Math.round((midnight(now) - midnight(ts)) / 86_400_000)
  return days > 1 && days < 30 ? `hace ${days} días` : spokenDate(ts, now)
}
