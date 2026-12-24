import { collection, doc } from "firebase/firestore"

import type { GroupSelection } from "@/components/pozo/group-combobox"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { db } from "@/lib/firebase"
import {
  createGroup,
  findGroupByName,
  syncGroupParticipants,
  type GroupRecord,
} from "@/lib/groups"
import { createPlayer, findPlayerByName, type PlayerRecord } from "@/lib/players"
import { createPozo } from "@/lib/pozo/factory"
import type { PozoConfig } from "@/lib/pozo/types"
import { savePozo } from "@/lib/storage"

type PozoDraft = {
  name: string
  group: GroupSelection
  /** In a pozo by pairs, 2k and 2k+1 are pair k. */
  players: PlayerSelection[]
  config: PozoConfig
}

type Context = {
  ownerId: string
  /** Every player and group this person can see. */
  roster: PlayerRecord[]
  groups: GroupRecord[]
}

/** Saves a pozo, with the players and the group that only existed as a typed
 *  name. Returns its id. */
export async function saveNewPozo(draft: PozoDraft, context: Context): Promise<string> {
  const { ownerId, roster } = context
  const groupId = await resolveGroup(draft.group, context)

  // A typed (not picked) name only reuses a player from *your* roster: the
  // full roster spans every organizer, and another club's "Juan Pérez" would
  // carry his account and stats into this pozo.
  const ownRoster = roster.filter((r) => r.ownerId === ownerId)
  const players = await Promise.all(
    draft.players.map(async ({ id, name }) => {
      if (id) return { id, name: name.trim() }
      const existing = findPlayerByName(ownRoster, name)
      if (existing) return { id: existing.id, name: existing.name }
      const newId = doc(collection(db, "players")).id
      await createPlayer({ id: newId, ownerId, name })
      return { id: newId, name: name.trim() }
    }),
  )

  // The accounts behind these players, so each one finds this pozo through
  // `where("linkedUids", "array-contains", uid)`. Players created just now
  // aren't linked to any account yet.
  const rosterById = new Map(roster.map((r) => [r.id, r]))
  const linkedUids = players
    .map((p) => rosterById.get(p.id)?.linkedUid)
    .filter((uid): uid is string => typeof uid === "string" && uid.length > 0)

  const teams =
    draft.config.format === "parejas"
      ? Array.from({ length: players.length / 2 }, (_, k) => ({
          playerA: players[2 * k].id,
          playerB: players[2 * k + 1].id,
        }))
      : undefined

  const pozo = createPozo({
    name: draft.name,
    players,
    teams,
    ownerId,
    groupId,
    linkedUids,
    config: draft.config,
  })
  await savePozo(pozo)

  // The linked participants are copied onto the group so that clientes can
  // read it through the participant rule. Not fatal: the pozo is saved, and
  // the next save into this group runs the sync again.
  if (groupId && pozo.linkedUids && pozo.linkedUids.length > 0) {
    try {
      await syncGroupParticipants(groupId, pozo.linkedUids)
    } catch (err) {
      console.error("syncGroupParticipants failed (non-fatal):", err)
    }
  }
  return pozo.id
}

async function resolveGroup(
  group: GroupSelection,
  { ownerId, groups }: Context,
): Promise<string | undefined> {
  if (group.id) return group.id
  if (!group.name.trim()) return undefined
  const existing = findGroupByName(groups, group.name)
  if (existing) return existing.id
  const id = doc(collection(db, "groups")).id
  await createGroup({ id, ownerId, name: group.name })
  return id
}
