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

export function subscribeList<T>(
  q: Query,
  read: (doc: QueryDocumentSnapshot) => T,
  onData: OnList<T>,
  onError?: (err: FirestoreError) => void,
): Unsubscribe {
  let known = false
  let reported: boolean | null = null
  return onSnapshot(
    q,
    // Without it, the server confirming the list at hand says nothing.
    { includeMetadataChanges: true },
    (snap) => {
      known ||= !snap.metadata.fromCache
      // It also fires when each write is acknowledged, with nothing to show.
      if (reported === known && snap.docChanges().length === 0) return
      reported = known
      onData(snap.docs.map(read), known)
    },
    onError,
  )
}
