import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  where,
  writeBatch,
} from "firebase/firestore"

import type { ClassRecord, ClassStudent } from "@/lib/classes"
import { maskEmail, normalizeEmail } from "@/lib/email"
import { db } from "@/lib/firebase"
import type { GroupRecord } from "@/lib/groups"
import type { PlayerRecord } from "@/lib/players"
import { decodePozo, pozoUpdate, stampSchedule, type StoredPozo } from "@/lib/pozo/codec"
import type { Pair, Pozo } from "@/lib/pozo/types"
import type { UserProfile } from "@/lib/user-profile"

/**
 * Merging two roster records that are really the same person: the organizer
 * typed "Juan" in one pozo and "Juan P" in another, or Juan signed up twice
 * with two emails. Everything that points at `source` is re-pointed at
 * `target`.
 *
 * With two accounts, one is kept and the other is closed: it loses its access
 * and its record stays as a marker (`mergedInto`), which is how the app tells
 * whoever signs in with it where their pozos went, instead of creating them a
 * new player.
 */

/** Each record is claimed by an account of its own: one has to be chosen. */
export function hasTwoAccounts(a: PlayerRecord, b: PlayerRecord): boolean {
  return Boolean(a.linkedUid && b.linkedUid && a.linkedUid !== b.linkedUid)
}

export type Account = {
  uid: string
  /** Null when its profile is gone and nobody ever invited it. */
  email: string | null
  /** Runs pozos of its own, which can't change hands. */
  organizer: boolean
  /** They deleted it: nobody can sign in with it any more. */
  gone: boolean
}

export async function loadAccount(player: PlayerRecord): Promise<Account> {
  const uid = player.linkedUid!
  // Someone who isn't an organizer any more may still have theirs.
  const owned = (name: string) =>
    getDocsFromServer(query(collection(db, name), where("ownerId", "==", uid), limit(1)))
  const [snap, ...own] = await Promise.all([
    getDocFromServer(doc(db, "users", uid)),
    owned("pozos"),
    owned("groups"),
  ])
  const profile = snap.data() as UserProfile | undefined
  return {
    uid,
    email: profile?.email || player.invitedEmail,
    organizer:
      profile?.role === "admin" || profile?.role === "superadmin" || own.some((q) => q.docs.length > 0),
    gone: !profile,
  }
}

type AccountSwap = { keep: string; closed: string }

function dedupe<T extends { id: string }>(list: T[]): T[] {
  return list.filter((item, i) => list.findIndex((other) => other.id === item.id) === i)
}

/**
 * Pure transform: re-point every reference to `source` inside one pozo doc
 * to `target`. Returns null when there's nothing to change (caller skips the
 * write).
 *
 * If both records somehow appear in the SAME pozo, the roster entry is
 * deduped; match pairings keep both slots pointing at the target — the
 * standings simply attribute all of those games to the merged player.
 */
export function mergePlayerInPozo(
  pozo: Pozo,
  source: PlayerRecord,
  target: PlayerRecord,
  accounts?: AccountSwap,
): Pozo | null {
  const plays = pozo.players.some((p) => p.id === source.id)
  const seesIt = Boolean(accounts && pozo.linkedUids?.includes(accounts.closed))
  if (!plays && !seesIt) return null

  const players = dedupe(
    pozo.players.map((p) => (p.id === source.id ? { id: target.id, name: target.name } : p)),
  )
  const swap = (id: string) => (id === source.id ? target.id : id)
  const swapPair = (pair: Pair) => ({ playerA: swap(pair.playerA), playerB: swap(pair.playerB) })
  const matches = pozo.matches.map((m) => ({
    ...m,
    teamA: swapPair(m.teamA),
    teamB: swapPair(m.teamB),
  }))

  // The account of the merged player keeps (or gains) access to this pozo.
  const mergedUid = accounts?.keep ?? target.linkedUid ?? source.linkedUid
  const uids = new Set(pozo.linkedUids ?? [])
  uids.delete(accounts?.closed ?? source.linkedUid ?? "")
  if (mergedUid) uids.add(mergedUid)

  return {
    ...pozo,
    players,
    matches,
    ...(pozo.teams && { teams: pozo.teams.map(swapPair) }),
    linkedUids: [...uids],
  }
}

/** The same for the students of a class. */
export function mergeStudents(
  students: ClassStudent[],
  source: PlayerRecord,
  target: PlayerRecord,
): ClassStudent[] | null {
  if (!students.some((s) => s.id === source.id)) return null
  return dedupe(students.map((s) => (s.id === source.id ? { id: target.id, name: target.name } : s)))
}

/**
 * All in one atomic batch. `keep` is the account the person goes on with, and
 * is only needed when each record has its own.
 *
 * Admin-only surface: reading EVERY pozo (there's no Firestore index into
 * the nested `players[].id` array, so we scan and filter client-side) and
 * writing pozos owned by other organizers both require admin-tier rules.
 */
export async function mergePlayers(
  sourceShown: PlayerRecord,
  targetShown: PlayerRecord,
  keep?: string,
): Promise<{ pozosUpdated: number }> {
  if (sourceShown.id === targetShown.id) {
    throw new Error("No podés unir a un jugador consigo mismo")
  }

  // Offline `getDocs` answers with the pozos in memory, and the ones missing
  // would be left pointing at a player that no longer exists.
  const [playerDocs, pozoDocs, groupDocs, classDocs] = await Promise.all(
    ["players", "pozos", "groups", "classes"].map((name) => getDocsFromServer(collection(db, name))),
  )
  const records = playerDocs.docs.map((d) => d.data() as PlayerRecord)
  let source = records.find((p) => p.id === sourceShown.id && !p.mergedInto)
  let target = records.find((p) => p.id === targetShown.id && !p.mergedInto)
  if (!source || !target) throw new Error("Uno de los dos jugadores ya no existe")

  let accounts: AccountSwap | undefined
  let mergedEmail: string | null = null
  const closedEmails = new Set<string>()
  if (hasTwoAccounts(source, target)) {
    if (keep !== source.linkedUid && keep !== target.linkedUid) {
      throw new Error("Las cuentas cambiaron. Volvé a elegir al jugador")
    }
    const [kept, closing] = keep === source.linkedUid ? [source, target] : [target, source]
    const [keptAccount, closed] = await Promise.all([loadAccount(kept), loadAccount(closing)])
    if (closed.organizer) {
      throw new Error(`La cuenta de ${closing.name} organiza pozos, no se puede cerrar`)
    }
    if (keptAccount.gone) throw new Error("Esa cuenta ya no existe. Elegí la otra")
    accounts = { keep: kept.linkedUid!, closed: closed.uid }
    mergedEmail = keptAccount.email && maskEmail(keptAccount.email)
    for (const email of [closed.email, closing.invitedEmail]) {
      if (email) closedEmails.add(normalizeEmail(email))
    }
    // The owner of a record can't change, and the one that's left mustn't
    // belong to the account that's closed: whoever goes on couldn't edit it.
    if (target.ownerId === closed.uid) {
      ;[source, target] = [target, { ...source, name: target.name, nameLower: target.nameLower }]
    }
  }

  // With an account goes every player it has: the one it got on signing up,
  // or the one in another organizer's roster.
  const merged = records.filter(
    (p) =>
      p.id === source.id ||
      (accounts && p.linkedUid === accounts.closed && !p.mergedInto && p.id !== target.id),
  )
  const mergedIds = new Set(merged.map((p) => p.id))

  const affected: { before: Pozo; after: Pozo }[] = []
  pozoDocs.forEach((d) => {
    const before = decodePozo(d.data() as StoredPozo)
    if (accounts && before.players.filter((p) => p.id === target.id || mergedIds.has(p.id)).length > 1) {
      throw new Error(`Los dos jugaron “${before.name}”, así que son personas distintas`)
    }
    const after = merged.reduce(
      (pozo, player) => mergePlayerInPozo(pozo, player, target, accounts) ?? pozo,
      before,
    )
    if (after !== before) affected.push({ before, after: stampSchedule(before, after) })
  })

  // Only the fields the merge changed: a pozo being played keeps the
  // results phones save while this runs.
  const batch = writeBatch(db)
  for (const { before, after } of affected) {
    const update = pozoUpdate(before, after, deleteField())
    if (update) batch.update(doc(db, "pozos", after.id), update)
  }

  const now = Date.now()
  classDocs.forEach((d) => {
    const before = (d.data() as ClassRecord).students
    const students = merged.reduce((list, player) => mergeStudents(list, player, target) ?? list, before)
    if (students !== before) batch.update(d.ref, { students, updatedAt: now })
  })

  const mergedUid = accounts?.keep ?? target.linkedUid ?? source.linkedUid
  const groupsPlayed = new Set(
    affected
      .filter(({ after }) => mergedUid && after.linkedUids?.includes(mergedUid))
      .map(({ after }) => after.groupId),
  )
  const closed = accounts?.closed
  groupDocs.forEach((d) => {
    const uids = (d.data() as GroupRecord).participantUids ?? []
    const leaves = closed !== undefined && uids.includes(closed)
    // Two writes: one can't add to a list and take from it at once.
    if (leaves) batch.update(d.ref, { participantUids: arrayRemove(closed) })
    if (mergedUid && !uids.includes(mergedUid) && (leaves || groupsPlayed.has(d.id))) {
      batch.update(d.ref, { participantUids: arrayUnion(mergedUid) })
    }
  })

  const patch: Partial<PlayerRecord> = { updatedAt: now }
  if (accounts) {
    const { name, nameLower } = target
    if (records.find((p) => p.id === target.id)!.name !== name) Object.assign(patch, { name, nameLower })
  }
  if (mergedUid && target.linkedUid !== mergedUid) patch.linkedUid = mergedUid
  if ((accounts?.keep === source.linkedUid || !target.invitedEmail) && source.invitedEmail) {
    patch.invitedEmail = source.invitedEmail
  }
  if (!mergedUid && !target.invitedAt && source.invitedAt) patch.invitedAt = source.invitedAt
  if (mergedUid && target.invitedAt) patch.invitedAt = null
  batch.update(doc(db, "players", target.id), patch)

  const marker = { mergedInto: target.id, updatedAt: now, ...(accounts && { mergedEmail }) }
  for (const record of records) {
    if (record.id === target.id) continue
    const ref = doc(db, "players", record.id)
    if (mergedIds.has(record.id)) {
      if (accounts) batch.update(ref, { ...marker, linkedUid: accounts.closed, invitedAt: null })
      else batch.delete(ref)
    } else if (record.mergedInto) {
      // Accounts closed by an earlier merge, into any of these two.
      if (mergedIds.has(record.mergedInto) || (accounts && record.mergedInto === target.id)) {
        batch.update(ref, marker)
      }
    } else if (
      accounts &&
      !record.linkedUid &&
      record.invitedEmail &&
      closedEmails.has(normalizeEmail(record.invitedEmail))
    ) {
      // An invitation still waiting for the closed account would open it again.
      batch.update(ref, { linkedUid: accounts.keep, invitedAt: null, updatedAt: now })
    }
  }
  await batch.commit()

  return { pozosUpdated: affected.length }
}
