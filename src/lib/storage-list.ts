import {
  onSnapshot,
  type FirestoreError,
  type Query,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore"

/**
 * `known` is false until the server answers. Without a connection Firestore
 * reports what it has at hand, which can be nothing or only a part.
 */
export type OnList<T> = (list: T[], known?: boolean) => void

/** What Firestore itself waits before it takes the phone for offline. */
const GIVE_UP_MS = 10_000

/**
 * With `complete`, a list that is only what other pages left in memory waits
 * for the server's: totals made with a part of it would be wrong.
 */
export function subscribeList<T>(
  q: Query,
  read: (doc: QueryDocumentSnapshot) => T,
  onData: OnList<T>,
  onError?: (err: FirestoreError) => void,
  { complete = false }: { complete?: boolean } = {},
): Unsubscribe {
  let known = false
  let waiting: ReturnType<typeof setTimeout> | undefined
  let reported: boolean | null = null
  const unsubscribe = onSnapshot(
    q,
    // Without it, the server confirming the list at hand says nothing.
    { includeMetadataChanges: true },
    (snap) => {
      known ||= !snap.metadata.fromCache
      // It also fires when each write is acknowledged, with nothing to show.
      if (reported === known && snap.docChanges().length === 0) return
      reported = known
      clearTimeout(waiting)
      const report = () => onData(snap.docs.map(read), known)
      if (complete && !known && snap.docs.length > 0) waiting = setTimeout(report, GIVE_UP_MS)
      else report()
    },
    (err) => {
      clearTimeout(waiting)
      onError?.(err)
    },
  )
  return () => {
    clearTimeout(waiting)
    unsubscribe()
  }
}
