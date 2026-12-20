import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore"

import { db } from "@/lib/firebase"
import { applyUpdate, decodePozo, pozoUpdate, type StoredPozo } from "@/lib/pozo/codec"
import type { Pozo } from "@/lib/pozo/types"

const COLLECTION = "pozos"
const DELETE = deleteField()

function pozoDoc(id: string) {
  return doc(db, COLLECTION, id)
}

export function subscribeUserPozos(
  ownerId: string,
  onData: (pozos: Pozo[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, COLLECTION),
    where("ownerId", "==", ownerId),
    orderBy("createdAt", "desc"),
  )
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => decodePozo(d.data() as StoredPozo)))
    },
    onError,
  )
}

/**
 * Pozos where the user is a participant (their uid is in the denormalized
 * `linkedUids` array). Only matches pozos created after the field was
 * added — older docs need to be re-saved by the owner to populate it.
 */
export function subscribeParticipantPozos(
  uid: string,
  onData: (pozos: Pozo[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, COLLECTION),
    where("linkedUids", "array-contains", uid),
    orderBy("createdAt", "desc"),
  )
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => decodePozo(d.data() as StoredPozo)))
    },
    onError,
  )
}

/**
 * Super-admin view: every pozo in the system. Firestore rules
 * (`/pozos` allow read if isOwner || isAdmin) already authorize this —
 * we just drop the client-side ownerId filter. Callers MUST gate on
 * `isSuperAdmin` before invoking; a regular user will hit a permission
 * error on the first non-owned doc.
 */
export function subscribeAllPozos(
  onData: (pozos: Pozo[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, COLLECTION), orderBy("createdAt", "desc"))
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => decodePozo(d.data() as StoredPozo)))
    },
    onError,
  )
}

/**
 * Super-admin nav badge: only pozos still in progress, so the layout
 * doesn't pull every finished pozo in the system on each page.
 */
export function subscribeActivePozos(
  onData: (pozos: Pozo[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, COLLECTION),
    where("status", "in", ["draft", "warmup", "playing"]),
  )
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => decodePozo(d.data() as StoredPozo)))
    },
    onError,
  )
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

export function subscribePozo(
  id: string,
  onData: (pozo: Pozo | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    pozoDoc(id),
    (snap) => {
      onData(snap.exists() ? withPending(decodePozo(snap.data() as StoredPozo)) : null)
    },
    onError,
  )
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
  } finally {
    pending.delete(update)
  }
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
