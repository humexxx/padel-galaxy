import * as React from "react"

import { useAuth } from "@/contexts/auth-context"
import {
  subscribeAllGroups,
  subscribeParticipantGroups,
  subscribeUserGroups,
  type GroupRecord,
} from "@/lib/groups"

export function useGroups() {
  const { user, isAdmin } = useAuth()
  const [groups, setGroups] = React.useState<GroupRecord[]>([])
  const [hydrated, setHydrated] = React.useState(false)
  const [known, setKnown] = React.useState(false)

  React.useEffect(() => {
    if (!user) {
      setGroups([])
      setHydrated(true)
      return
    }
    setHydrated(false)

    // Admins see every group, the same way they see every player: groups
    // are labels the organizers share, and an admin opening a colleague's
    // pozo has to see (and keep) its group. Rules allow `isAdmin` reads.
    if (isAdmin) {
      return subscribeAllGroups(
        (list, known = true) => {
          setGroups(list)
          setKnown(known)
          setHydrated(true)
        },
        (err) => {
          console.error("subscribeAllGroups failed:", err)
          setKnown(false)
          setHydrated(true)
        },
      )
    }

    // Everyone else gets the union of "groups I own" + "groups I'm a
    // participant in" (denormalized via `participantUids`). Most
    // clientes own none and participate in some; most organizers own
    // some and participate in zero. The merge handles both cleanly.
    //
    // Two listeners + client-side dedup by id. We can't OR two
    // where-clauses in a single Firestore query without composite
    // workarounds, and the extra listener is cheap at this scale.
    let owned: GroupRecord[] = []
    let participant: GroupRecord[] = []
    let ownedReady = false
    let participantReady = false
    let ownedKnown = false
    let participantKnown = false
    const flush = () => {
      const byId = new Map<string, GroupRecord>()
      for (const g of owned) byId.set(g.id, g)
      for (const g of participant) if (!byId.has(g.id)) byId.set(g.id, g)
      const merged = [...byId.values()].sort((a, b) =>
        a.nameLower.localeCompare(b.nameLower),
      )
      setGroups(merged)
      setKnown(ownedKnown && participantKnown)
      if (ownedReady && participantReady) setHydrated(true)
    }
    const unsubOwned = subscribeUserGroups(
      user.uid,
      (list, known = true) => {
        owned = list
        ownedKnown = known
        ownedReady = true
        flush()
      },
      (err) => {
        // Surface errors so the hook doesn't get stuck "loading forever"
        // when a rule mismatch silently rejects the listener — instead
        // we mark the branch ready with an empty list and the empty
        // state renders.
        console.error("subscribeUserGroups failed:", err)
        owned = []
        ownedKnown = false
        ownedReady = true
        flush()
      },
    )
    const unsubParticipant = subscribeParticipantGroups(
      user.uid,
      (list, known = true) => {
        participant = list
        participantKnown = known
        participantReady = true
        flush()
      },
      (err) => {
        console.error("subscribeParticipantGroups failed:", err)
        participant = []
        participantKnown = false
        participantReady = true
        flush()
      },
    )
    return () => {
      unsubOwned()
      unsubParticipant()
    }
  }, [user, isAdmin])

  // Empty, but not because there are none: they couldn't be read.
  const unavailable = Boolean(user) && hydrated && !known && groups.length === 0

  return { groups, hydrated, known, unavailable }
}

export function useGroup(id: string) {
  const { groups, hydrated, known } = useGroups()
  const group = React.useMemo(
    () => groups.find((g) => g.id === id) ?? null,
    [groups, id],
  )
  return { group, hydrated, unavailable: hydrated && !known && !group }
}
