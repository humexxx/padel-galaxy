import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocFromServer,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  waitForPendingWrites,
  setDoc,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore"

import { db } from "@/lib/firebase"
import {
  applyUpdate,
  decodePozo,
  pozoUpdate,
  rescueOrphanScores,
  type StoredPozo,
} from "@/lib/pozo/codec"
import type { Match, Pozo } from "@/lib/pozo/types"
import { subscribeList, type OnList } from "@/lib/storage-list"

const COLLECTION = "pozos"
const DELETE = deleteField()

function pozoDoc(id: string) {
  return doc(db, COLLECTION, id)
}

function readPozo(d: QueryDocumentSnapshot): Pozo {
  return decodePozo(d.data() as StoredPozo)
}

export function subscribeUserPozos(
  ownerId: string,
  onData: OnList<Pozo>,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, COLLECTION),
    where("ownerId", "==", ownerId),
    orderBy("createdAt", "desc"),
  )
  return subscribeList(q, readPozo, onData, onError)
}

/**
 * Pozos where the user is a participant (their uid is in the denormalized
 * `linkedUids` array). Only matches pozos created after the field was
 * added — older docs need to be re-saved by the owner to populate it.
 */
export function subscribeParticipantPozos(
  uid: string,
  onData: OnList<Pozo>,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, COLLECTION),
    where("linkedUids", "array-contains", uid),
    orderBy("createdAt", "desc"),
  )
  return subscribeList(q, readPozo, onData, onError)
}

/**
 * Super-admin view: every pozo in the system. Firestore rules
 * (`/pozos` allow read if isOwner || isAdmin) already authorize this —
 * we just drop the client-side ownerId filter. Callers MUST gate on
 * `isSuperAdmin` before invoking; a regular user will hit a permission
 * error on the first non-owned doc.
 */
export function subscribeAllPozos(
  onData: OnList<Pozo>,
  onError?: (err: Error) => void,
  options?: { complete?: boolean },
): Unsubscribe {
  const q = query(collection(db, COLLECTION), orderBy("createdAt", "desc"))
  return subscribeList(q, readPozo, onData, onError, options)
}

/**
 * Super-admin nav badge: only pozos still in progress, so the layout
 * doesn't pull every finished pozo in the system on each page.
 */
export function subscribeActivePozos(
  onData: OnList<Pozo>,
  onError?: (err: Error) => void,
  options?: { complete?: boolean },
): Unsubscribe {
  const q = query(
    collection(db, COLLECTION),
    where("status", "in", ["draft", "warmup", "playing"]),
  )
  return subscribeList(q, readPozo, onData, onError, options)
}

/**
 * This phone's writes to each pozo that the server hasn't acknowledged
 * yet. A snapshot can be emitted before the latest of them was applied
 * locally; laying them over it (they are idempotent field sets) keeps the
 * screen from flicking back to an older state in between.
 */
const pendingWrites = new Map<string, Set<Record<string, unknown>>>()

function withPending(pozo: Pozo): Pozo {
  const pending = pendingWrites.get(pozo.id)
  if (!pending || pending.size === 0) return pozo
  let next = pozo
  for (const update of pending) next = applyUpdate(next, update, DELETE)
  return next
}

/** `known` is false when there is no pozo only because nobody answered. */
type OnPozo = (pozo: Pozo | null, known?: boolean) => void

// Who is showing each pozo, so a refused write can push the stored version
// to the screen right away (see refreshPozo).
const viewers = new Map<string, Set<OnPozo>>()

export function subscribePozo(
  id: string,
  onData: OnPozo,
  onError?: (err: Error) => void,
): Unsubscribe {
  const set = viewers.get(id) ?? new Set()
  viewers.set(id, set)
  set.add(onData)
  const unsub = onSnapshot(
    pozoDoc(id),
    (snap) => {
      snapshotSeq.set(id, (snapshotSeq.get(id) ?? 0) + 1)
      onData(snap.exists() ? withPending(decodePozo(snap.data() as StoredPozo)) : null, !snap.metadata.fromCache)
    },
    onError,
  )
  return () => {
    set.delete(onData)
    unsub()
  }
}

// Counts snapshots per pozo, so a server read can tell whether a newer
// snapshot arrived while it was in flight.
const snapshotSeq = new Map<string, number>()

/** Puts a server read on screen — unless a newer snapshot already did. */
function showStored(id: string, stored: StoredPozo | null, seqAtRead: number) {
  if ((snapshotSeq.get(id) ?? 0) !== seqAtRead) return
  const pozo = stored ? withPending(decodePozo(stored)) : null
  for (const show of viewers.get(id) ?? []) show(pozo)
}

/**
 * Drop keys whose value is `undefined`. Firestore rejects undefined as a
 * field value ("Unsupported field value: undefined") rather than treating
 * it as absent, so an optional field left unset — `groupId` on a pozo with
 * no group — would fail the whole write.
 *
 * Shallow on purpose: `undefined` only ever shows up on Pozo's optional
 * top-level fields, and walking `players`/`matches` on every save would
 * cost more than it protects.
 *
 * Safe with `setDoc` (no merge) because that replaces the document: a
 * dropped key means the field is genuinely removed, which is exactly what
 * clearing a pozo's group should do.
 */
function stripUndefined<T extends object>(value: T): T {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined) out[k] = v
  }
  return out as T
}

/** Writes a whole pozo: creating one. A pozo being played is saved with
 *  `savePozoChanges`, which never overwrites another device's results. */
export async function savePozo(pozo: Pozo): Promise<void> {
  await setDoc(pozoDoc(pozo.id), stripUndefined(pozo))
}

/** Writes only what changed between two versions of a pozo (see
 *  `pozoUpdate`). Resolves without writing when nothing changed. */
export async function savePozoChanges(prev: Pozo, next: Pozo): Promise<void> {
  const update = pozoUpdate(prev, next, DELETE)
  if (!update) return
  const pending = pendingWrites.get(next.id) ?? new Set()
  pendingWrites.set(next.id, pending)
  pending.add(update)
  try {
    await updateDoc(pozoDoc(next.id), update)
  } catch (err) {
    // Drop the refused write from the overlay before anything else — and
    // every queued schedule write built on top of it, which will be
    // refused too — or the screen keeps showing the refused round.
    pending.delete(update)
    if ((err as { code?: string }).code === "permission-denied") {
      if (update.matches) {
        const conflict = await handleRefusedSchedule(next.id, update)
        if (conflict) throw conflict
      } else if (isProgressOnly(update) && (await alreadyAsFar(next))) {
        // e.g. two phones tapped "Empezar a jugar" together: the other one
        // got there first and nothing is missing.
        throw new ScheduleConflictError({ recovered: 0, lost: 0, differing: 0 }, { silent: true })
      }
    }
    throw err
  } finally {
    pending.delete(update)
  }
}

type RescueResult = { recovered: number; lost: number; differing: number }

const STATUS_RANK = { draft: 0, warmup: 1, playing: 2, finished: 3 } as const

const PROGRESS_FIELDS = new Set([
  "status", "currentRound", "startedAt", "roundStartedAt", "warmupEndsAt", "endsAt", "finishedAt",
])

/** A write that only moves the pozo along (start play, finish), nothing
 *  like a result or a group change whose refusal the user must see. */
function isProgressOnly(update: Record<string, unknown>): boolean {
  return Object.keys(update).every((k) => PROGRESS_FIELDS.has(k))
}

/** Whether the stored pozo has already progressed as far as `next`. */
async function alreadyAsFar(next: Pozo): Promise<boolean> {
  const seq = snapshotSeq.get(next.id) ?? 0
  try {
    const snap = await getDocFromServer(pozoDoc(next.id))
    if (!snap.exists()) return false
    const stored = snap.data() as StoredPozo
    const ahead =
      STATUS_RANK[stored.status] >= STATUS_RANK[next.status] &&
      stored.currentRound >= next.currentRound
    if (ahead) showStored(next.id, stored, seq)
    return ahead
  } catch {
    return false
  }
}

type ConflictReason = "advanced" | "changed" | "finished" | "unverified"

// Schedule ids of refused writes already reported, per pozo.
const reportedChains = new Map<string, Set<unknown>>()

/** A schedule change was refused because another phone's landed first. */
export class ScheduleConflictError extends Error {
  readonly recovered: number
  readonly lost: number
  /** Results that went to a match the other phone had already scored
   *  differently: theirs was kept. */
  readonly differing: number
  /** The results typed into the refused round couldn't be checked yet
   *  (no connection); it is retried when the phone comes back online. */
  readonly unchecked: boolean
  /** Nothing to tell the user: another refused write of the same conflict
   *  already did, or the stored round is the same one this phone planned. */
  readonly silent: boolean
  /** What the other phone did: moved to another round, closed the pozo, or
   *  unknown yet because the server couldn't be reached to check. */
  readonly reason: ConflictReason
  constructor(
    result: RescueResult | null,
    { silent = false, reason = "advanced" }: { silent?: boolean; reason?: ConflictReason } = {},
  ) {
    super("schedule conflict")
    this.name = "ScheduleConflictError"
    this.recovered = result?.recovered ?? 0
    this.lost = result?.lost ?? 0
    this.differing = result?.differing ?? 0
    this.unchecked = result === null
    this.silent = silent
    this.reason = reason
  }
}

const rescues = new Map<string, Promise<RescueResult | null>>()
// Every refused round per pozo, so each rescue pass covers all of them.
const refusedRounds = new Map<string, Map<string, Match>>()

// Notified when a rescue that had to wait for the connection finishes, so
// the screen can tell the user what happened to those results.
type LateRescueListener = (pozoId: string, result: RescueResult, wasUnverified: boolean) => void
const lateRescueListeners = new Set<LateRescueListener>()
export function onLateRescue(listener: LateRescueListener) {
  lateRescueListeners.add(listener)
  return () => lateRescueListeners.delete(listener)
}

function isOffline(err?: unknown): boolean {
  const code = (err as { code?: string } | null | undefined)?.code
  return code === "unavailable" || (typeof navigator !== "undefined" && !navigator.onLine)
}

/**
 * A schedule write came back refused. If the stored pozo really moved on
 * without it (another phone advanced first, or closed the pozo), show the
 * stored version now and rescue what was typed into the refused round;
 * returns the conflict to report. Returns null when the refusal had
 * another cause.
 */
async function handleRefusedSchedule(
  pozoId: string,
  update: Record<string, unknown>,
): Promise<ScheduleConflictError | null> {
  const refusedPrev = (update.schedulePrev as string | null | undefined) ?? null
  const refusedMatches = update.matches as Match[]

  let stored: StoredPozo | null = null
  let reachable = true
  const seq = snapshotSeq.get(pozoId) ?? 0
  try {
    const snap = await getDocFromServer(pozoDoc(pozoId))
    stored = snap.exists() ? (snap.data() as StoredPozo) : null
  } catch (err) {
    // Offline again: assume the conflict, the rescue retries online. Any
    // other failure means the refusal wasn't about the schedule.
    if (!isOffline(err)) return null
    reachable = false
  }

  // Same schedule underneath: only a pozo closed meanwhile explains it.
  if (stored && (stored.scheduleId ?? null) === refusedPrev && stored.status !== "finished") {
    return null
  }
  const reason: ConflictReason = !reachable
    ? "unverified"
    : stored?.status === "finished"
      ? "finished"
      : typeof update.currentRound === "number" && (stored?.currentRound ?? 0) < update.currentRound
        ? "changed"
        : "advanced"

  // Built on a refused write already reported: same conflict, once.
  const reported = reportedChains.get(pozoId) ?? new Set<unknown>()
  reportedChains.set(pozoId, reported)
  const alreadyReported = reported.has(update.schedulePrev)
  reported.add(update.scheduleId)

  if (reachable) {
    // Chain first, so the stored version isn't drawn under writes that
    // will be refused too.
    dropRefusedChain(pozoId, update, stored)
    showStored(pozoId, stored, seq)
  }

  // The stored schedule already holds every match of the refused one (the
  // other phone planned the identical round): nothing was lost.
  if (stored && reason === "advanced") {
    const storedIds = new Set(decodePozo(stored).matches.map((m) => m.id))
    if (refusedMatches.every((m) => storedIds.has(m.id))) {
      return new ScheduleConflictError({ recovered: 0, lost: 0, differing: 0 }, { silent: true })
    }
  }

  const known = refusedRounds.get(pozoId) ?? new Map<string, Match>()
  refusedRounds.set(pozoId, known)
  for (const m of refusedMatches) known.set(m.id, m)

  const running = rescues.get(pozoId)
  if (running) {
    // Joined to the rescue already reporting this conflict; one more pass
    // covers this write's round in case it started before it was added.
    await running.catch(() => null)
    const extra = await rescueRefusedRounds(pozoId)
    if (!extra) retryWhenOnline(pozoId, reason === "unverified")
    const found = extra && extra.recovered + extra.lost + extra.differing > 0
    return new ScheduleConflictError(extra, { silent: !found && extra !== null, reason })
  }
  const rescue = rescueRefusedRounds(pozoId)
  rescues.set(pozoId, rescue)
  try {
    const result = await rescue
    if (!result) retryWhenOnline(pozoId, reason === "unverified")
    const found = result && result.recovered + result.lost + result.differing > 0
    return new ScheduleConflictError(result, { reason, silent: alreadyReported && !found })
  } finally {
    rescues.delete(pozoId)
  }
}

/**
 * Removes from the overlay the queued schedule writes built on a refused
 * one (they'll be refused too) — unless the stored schedule is the one
 * they build on, as when the other phone stored the identical round.
 */
function dropRefusedChain(
  pozoId: string,
  refused: Record<string, unknown>,
  stored: StoredPozo | null,
) {
  const pending = pendingWrites.get(pozoId)
  if (!pending) return
  if (stored && stored.scheduleId === refused.scheduleId) return
  const chain = new Set([refused.scheduleId])
  for (let grew = true; grew; ) {
    grew = false
    for (const u of pending) {
      if (u.matches && chain.has(u.schedulePrev)) {
        pending.delete(u)
        chain.add(u.scheduleId)
        grew = true
      }
    }
  }
}

const RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000, 120_000]
const retrying = new Set<string>()

/**
 * Tries the rescue again until a pass reaches the server: on a backoff
 * timer (flaky wifi can fail without the phone ever going "offline") and
 * as soon as the phone reports being back online.
 */
function retryWhenOnline(pozoId: string, unverified = false) {
  if (typeof window === "undefined" || retrying.has(pozoId)) return
  retrying.add(pozoId)
  let attempt = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const finish = () => {
    retrying.delete(pozoId)
    window.removeEventListener("online", tryNow)
    clearTimeout(timer)
  }
  function schedule() {
    const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]
    attempt++
    timer = setTimeout(tryNow, delay)
  }
  function tryNow() {
    clearTimeout(timer)
    rescueRefusedRounds(pozoId)
      .then((result) => {
        if (!result) return schedule()
        finish()
        for (const listener of lateRescueListeners) listener(pozoId, result, unverified)
      })
      .catch((err) => {
        // rescueRefusedRounds only rethrows what retrying can't fix.
        console.error("rescue retry gave up:", err)
        finish()
      })
  }
  window.addEventListener("online", tryNow)
  schedule()
}

const SETTLE_TIMEOUT_MS = 8_000

/**
 * Waits for this phone's queued writes to reach the server. Online it
 * waits as long as that takes (a slow club network is still a network);
 * offline it gives up after a while instead of hanging until reconnect.
 */
async function pendingWritesSettled(): Promise<boolean> {
  for (;;) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), SETTLE_TIMEOUT_MS)
    })
    try {
      const settled = await Promise.race([waitForPendingWrites(db).then(() => true as const), timeout])
      if (settled) return true
      if (isOffline()) return false
    } finally {
      clearTimeout(timer)
    }
  }
}

/**
 * Whether nothing typed on this phone lives only in its memory, so the page
 * can be reloaded. False if that takes longer than `ms` to become true.
 */
export async function savedWithin(ms: number): Promise<boolean> {
  const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), ms))
  const sent = await Promise.race([waitForPendingWrites(db).then(() => true as const), timeout])
  return sent && rescues.size === 0 && retrying.size === 0
}

/**
 * Moves the results typed into this pozo's refused rounds onto the stored
 * round (see rescueOrphanScores). Repeats while it keeps finding some,
 * because a result queued just behind a refused write can land after a
 * pass. Resolves null when it couldn't reach the server.
 */
async function rescueRefusedRounds(pozoId: string): Promise<RescueResult | null> {
  const total: RescueResult = { recovered: 0, lost: 0, differing: 0 }
  try {
    for (let pass = 0; pass < 3; pass++) {
      if (!(await pendingWritesSettled())) return null
      const refused = [...(refusedRounds.get(pozoId)?.values() ?? [])]
      // Counted from what the committed attempt returns: the callback can
      // run more than once when the document changes underneath it.
      const result = await runTransaction(db, async (tx) => {
        const snap = await tx.get(pozoDoc(pozoId))
        if (!snap.exists()) return null
        const r = rescueOrphanScores(snap.data() as StoredPozo, refused, DELETE)
        if (Object.keys(r.update).length > 0) tx.update(pozoDoc(pozoId), r.update)
        return r
      })
      if (!result || Object.keys(result.update).length === 0) break
      total.recovered += result.recovered
      total.lost += result.lost
      total.differing += result.differing
    }
  } catch (err) {
    console.error("rescueRefusedRounds failed:", err)
    if (isOffline(err)) return null
    throw err
  }
  return total
}

/**
 * Admin shortcut: random results for the round's matches that still have
 * none — on the server, not just on this screen, so a score another phone
 * saved a moment ago is never replaced. Needs a connection (transaction).
 */
export async function fillMissingScores(
  pozoId: string,
  round: number,
  score: () => [number, number],
): Promise<void> {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(pozoDoc(pozoId))
    if (!snap.exists()) return
    const pozo = decodePozo(snap.data() as StoredPozo)
    const update: Record<string, unknown> = {}
    for (const m of pozo.matches) {
      if (m.round !== round || (m.gamesA !== null && m.gamesB !== null)) continue
      const [gamesA, gamesB] = score()
      update[`scores.${m.id}`] = { gamesA, gamesB }
    }
    if (Object.keys(update).length > 0) tx.update(pozoDoc(pozoId), update)
  })
}

export async function patchPozo(id: string, patch: Partial<Pozo>): Promise<void> {
  await updateDoc(pozoDoc(id), patch)
}

export async function removePozo(id: string): Promise<void> {
  await deleteDoc(pozoDoc(id))
}
