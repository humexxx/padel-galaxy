import {
  collection,
  query,
  where,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore"

import { db } from "@/lib/firebase"
import {
  computePozoStandings,
  finalRoundOrder,
  rankStandings,
  type StandingsSort,
} from "@/lib/pozo/standings"
import { decodePozo, type StoredPozo } from "@/lib/pozo/codec"
import type { PlayerStanding, Pozo } from "@/lib/pozo/types"
import { subscribeList, type OnList } from "@/lib/storage-list"

/** A single data point in a player's history — one finished pozo. */
export type PlayerPozoStat = {
  pozoId: string
  pozoName: string
  /** Group this pozo belongs to, or null if it was created before groups. */
  groupId: string | null
  /** Millis since epoch — finishedAt if available, else createdAt. */
  date: number
  /** How many players (or pairs) were ranked — the scale a position is out of. */
  playerCount: number
  /** True for a pozo by pairs, where the position is the pair's. */
  byPairs: boolean
  /** Games this player accumulated in the pozo (sum across all their matches). */
  gamesWon: number
  /** Matches the player's team won. */
  matchesWon: number
  /** matchesPlayed - matchesWon - matchesTied (real losses, not ties). */
  matchesLost: number
  /** Tournament-style: 3 * win + 1 * tie. */
  points: number
  /** Final position (1-based) under the ranking the caller picked. */
  finalPosition: number
}

const COLLECTION = "pozos"

/**
 * Who is looking, which decides which pozos they're allowed to read.
 *
 * An admin can read every pozo (see the `isAdmin()` read rule), so their
 * view of a player is the player's whole history, whoever organized each
 * pozo. Everyone else can only read pozos they own or play in, so a
 * cliente sees their own history in full and, on someone else's profile,
 * the pozos they shared with that player.
 */
export type HistoryViewer = { uid: string; isAdmin: boolean }

/**
 * Subscribe to the FINISHED pozos that include `playerId`.
 *
 * Pozos store players as objects, so "contains player X" can't be a
 * Firestore filter without a denormalized field; each branch fetches what
 * the viewer can read and filters in memory.
 */
export function subscribePlayerPozos(
  viewer: HistoryViewer,
  playerId: string,
  onData: OnList<Pozo>,
  onError?: (err: Error) => void,
): Unsubscribe {
  const keep = (pozos: Iterable<Pozo>) =>
    [...pozos].filter(
      (p) => p.status === "finished" && p.players.some((x) => x.id === playerId),
    )

  const read = (d: QueryDocumentSnapshot) => decodePozo(d.data() as StoredPozo)

  if (viewer.isAdmin) {
    // Single-field equality: served by the automatic index.
    const q = query(collection(db, COLLECTION), where("status", "==", "finished"))
    return subscribeList(q, read, (list, known) => onData(keep(list), known), onError, {
      complete: true,
    })
  }

  let owned: Pozo[] = []
  let participant: Pozo[] = []
  let ownedReady = false
  let participantReady = false
  // What is in memory is all of them: the navigation keeps the same two lists.
  let ownedKnown = false
  let participantKnown = false

  function flush() {
    if (!ownedReady || !participantReady) return
    const byId = new Map<string, Pozo>()
    for (const p of owned) byId.set(p.id, p)
    for (const p of participant) byId.set(p.id, p)
    onData(keep(byId.values()), ownedKnown && participantKnown)
  }

  // Either branch failing (a denied read, an index still building) must
  // not blank the other, so each marks itself ready and flushes.
  const unsubOwned = subscribeList(
    query(collection(db, COLLECTION), where("ownerId", "==", viewer.uid)),
    read,
    (list, known = true) => {
      owned = list
      ownedKnown = known || list.length > 0
      ownedReady = true
      flush()
    },
    (err) => {
      onError?.(err)
      ownedReady = true
      flush()
    },
  )
  const unsubParticipant = subscribeList(
    query(
      collection(db, COLLECTION),
      where("linkedUids", "array-contains", viewer.uid),
    ),
    read,
    (list, known = true) => {
      participant = list
      participantKnown = known || list.length > 0
      participantReady = true
      flush()
    },
    (err) => {
      onError?.(err)
      participantReady = true
      flush()
    },
  )

  return () => {
    unsubOwned()
    unsubParticipant()
  }
}

export function computeStat(
  pozo: Pozo,
  playerId: string,
  sort: StandingsSort,
): PlayerPozoStat | null {
  const isMine = (s: PlayerStanding) =>
    s.player.id === playerId || s.partner?.id === playerId
  const standings = computePozoStandings(pozo)
  const me = standings.find(isMine)
  if (!me) return null
  const sorted = rankStandings(standings, sort, pozo.matches, finalRoundOrder(pozo))
  const idx = sorted.findIndex(isMine)
  return {
    pozoId: pozo.id,
    pozoName: pozo.name,
    groupId: pozo.groupId ?? null,
    date: pozo.finishedAt ?? pozo.createdAt,
    playerCount: standings.length,
    byPairs: standings.some((s) => s.partner),
    gamesWon: me.gamesWon,
    matchesWon: me.matchesWon,
    matchesLost: me.matchesLost,
    points: me.points,
    finalPosition: idx + 1,
  }
}

/** One stat per pozo, oldest first so a chart reads left to right. */
export function buildPlayerHistory(
  pozos: Pozo[],
  playerId: string,
  sort: StandingsSort,
): PlayerPozoStat[] {
  return pozos
    .map((p) => computeStat(p, playerId, sort))
    .filter((s): s is PlayerPozoStat => s !== null)
    .sort((a, b) => a.date - b.date)
}

export type HistorySummary = {
  pozos: number
  wins: number
  podiums: number
  bestPosition: number | null
  averagePosition: number | null
}

export function summarizeHistory(stats: PlayerPozoStat[]): HistorySummary {
  if (stats.length === 0) {
    return { pozos: 0, wins: 0, podiums: 0, bestPosition: null, averagePosition: null }
  }
  const positions = stats.map((s) => s.finalPosition)
  const total = positions.reduce((a, b) => a + b, 0)
  return {
    pozos: stats.length,
    wins: positions.filter((p) => p === 1).length,
    podiums: positions.filter((p) => p <= 3).length,
    bestPosition: Math.min(...positions),
    averagePosition: Math.round((total / positions.length) * 10) / 10,
  }
}
