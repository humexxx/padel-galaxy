export type PairingAlgorithm = "balanced" | "random" | "snake"

export type PozoStatus = "draft" | "warmup" | "playing" | "finished"

/**
 * "americano": everyone signs up alone and partners rotate every round.
 * "parejas": pairs are fixed for the whole pozo and play against each other.
 */
export type PozoFormat = "americano" | "parejas"

export type Player = {
  id: string
  name: string
}

export type Pair = {
  playerA: string
  playerB: string
}

export type Match = {
  id: string
  round: number
  court: number
  teamA: Pair
  teamB: Pair
  gamesA: number | null
  gamesB: number | null
}

export type PozoConfig = {
  /** Absent on pozos created before formats existed, which are americanos. */
  format?: PozoFormat
  courts: number
  matchesPerPlayer: number
  totalDurationMin: number
  warmupMin: number
  /**
   * When true (default) the warmup eats into `totalDurationMin`, so play time
   * is `totalDurationMin - warmupMin`. When false, warmup is added on top:
   * total wall-clock time is `warmupMin + totalDurationMin`.
   * Optional for backwards-compat with pozos created before this flag existed.
   */
  warmupIncludedInTotal?: boolean
  algorithm: PairingAlgorithm
  allowRepeatPairs: boolean
  /**
   * One extra round at the end, seeded from the table: 1° vs 2° for the
   * title, 3° vs 4° and so on (by pairs), or the top four together, the
   * next four together… (americano). Absent on older pozos: no final.
   */
  finalRound?: boolean
}

export type Pozo = {
  id: string
  ownerId: string
  /**
   * Group this pozo belongs to. Required for new pozos created via the form,
   * but kept optional in the type for backwards-compat: pozos created before
   * the groups feature have no groupId until the migration script runs.
   */
  groupId?: string
  name: string
  createdAt: number
  status: PozoStatus
  config: PozoConfig
  players: Player[]
  /** The fixed pairs of a "parejas" pozo, in sign-up order. */
  teams?: Pair[]
  /**
   * Denormalized list of Firebase Auth UIDs for the players that have a
   * linked user account (i.e. `players/{id}.linkedUid` is set). Maintained
   * so a participant can `where('linkedUids', 'array-contains', myUid)`
   * to discover the pozos they belong to without owning them. Optional
   * for backwards-compat with pozos created before this field existed —
   * they just won't be visible to non-owner participants until re-saved.
   */
  linkedUids?: string[]
  matches: Match[]
  currentRound: number
  totalRounds: number
  startedAt: number | null
  warmupEndsAt: number | null
  endsAt: number | null
  finishedAt: number | null
  /**
   * Millis when the CURRENT round started playing. Set by `beginPlay` and
   * refreshed by `advanceRound`; used to derive the per-match countdown
   * (`roundStartedAt + matchDuration`). Optional for backwards-compat:
   * pozos started before this field existed fall back to the whole-pozo
   * timer.
   */
  roundStartedAt?: number | null
  /**
   * A fresh random id for every version of the schedule (`matches`), and
   * the id of the version it was built on. The rules only accept a
   * schedule change whose `schedulePrev` is the stored `scheduleId`, so a
   * phone that advanced a round someone else already advanced is refused —
   * and so is anything it queued on top of that. Absent on older pozos.
   */
  scheduleId?: string
  schedulePrev?: string | null
}

export type PlayerStanding = {
  player: Player
  /** Set on a "parejas" pozo's rows: the row is the pair `player` + `partner`. */
  partner?: Player
  matchesPlayed: number
  matchesWon: number
  /** Matches that ended in a tie (gamesA === gamesB). */
  matchesTied: number
  /** Matches the player's team lost outright (no ties counted). */
  matchesLost: number
  gamesWon: number
  gamesLost: number
  gamesDiff: number
  points: number
}
