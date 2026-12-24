import * as React from "react"

import type { GroupSelection } from "@/components/pozo/group-combobox"
import type { Lineup } from "@/components/pozo/form/last-lineup"
import {
  fillWithTestPlayers,
  isFilled,
  nextSlot,
  pairsOf,
  removePair,
  removePlayer,
  repeatedNames,
  setPlayer,
} from "@/components/pozo/form/slots"
import type { PlayerSelection } from "@/components/pozo/player-combobox"
import { normalizeName, type PlayerRecord } from "@/lib/players"
import {
  computeTotalRounds,
  defaultMatchesPerPlayer,
  defaultMatchesPerTeam,
} from "@/lib/pozo/algorithms"
import { DEFAULT_CONFIG, computeMatchDurationMin } from "@/lib/pozo/factory"
import type { PairingAlgorithm, PozoConfig, PozoFormat } from "@/lib/pozo/types"

const MIN_PLAYERS = 8
export const MIN_COURTS = 2
export const MAX_COURTS = 8

/** What keeps the pozo from being created, and the part of the form it is in. */
export type PozoIssue = {
  field: "players" | "repeated" | "time" | "name"
  message: string
}

const nameList = new Intl.ListFormat("es", { type: "conjunction" })

export function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

function defaultName(): string {
  const date = new Date().toLocaleDateString("es-AR", { day: "numeric", month: "long" })
  return `Pozo del ${date}`
}

/** The state of the form and everything that follows from it. */
export function usePozoForm() {
  const [name, setName] = React.useState(defaultName)
  const [group, setGroup] = React.useState<GroupSelection>({ id: null, name: "" })
  const [format, setFormat] = React.useState<PozoFormat>("americano")
  const [courts, setCourts] = React.useState(DEFAULT_CONFIG.courts)
  const [slots, setSlots] = React.useState<PlayerSelection[]>([])
  // Null follows the default, which depends on the players and the courts.
  const [matchesOverride, setMatchesOverride] = React.useState<number | null>(null)
  const [totalDurationMin, setTotalDurationMin] = React.useState(DEFAULT_CONFIG.totalDurationMin)
  const [warmupMin, setWarmupMin] = React.useState(DEFAULT_CONFIG.warmupMin)
  const [warmupIncluded, setWarmupIncluded] = React.useState(
    DEFAULT_CONFIG.warmupIncludedInTotal ?? true,
  )
  const [algorithm, setAlgorithm] = React.useState<PairingAlgorithm>(DEFAULT_CONFIG.algorithm)
  const [allowRepeatPairs, setAllowRepeatPairs] = React.useState(DEFAULT_CONFIG.allowRepeatPairs)
  // On by default for pairs (a real final), off for americano.
  const [finalRound, setFinalRound] = React.useState(false)
  const byPairs = format === "parejas"

  // A pair counts once both are there; a half-filled one is an error and an
  // empty one is ignored.
  const chosen = slots.filter(isFilled)
  const pairs = byPairs ? pairsOf(slots) : []
  const complete = pairs.filter(({ players }) => players.every(isFilled))
  const playing = byPairs ? complete.flatMap((p) => p.players) : chosen
  const half = pairs.find(({ players }) => isFilled(players[0]) !== isFilled(players[1]))
  const places = Math.max(MIN_PLAYERS, courts * 4)
  // More people than places is fine: they take turns. Both in pairs when it
  // is by pairs.
  const missing = Math.max(0, places - playing.length) / (byPairs ? 2 : 1)
  const resting = Math.max(0, playing.length - places) / (byPairs ? 2 : 1)

  // While players are missing, the numbers are the ones of a full pozo.
  const expected = Math.max(playing.length, places)
  const defaultMatches = byPairs
    ? defaultMatchesPerTeam(expected / 2, courts)
    : defaultMatchesPerPlayer(expected, courts)
  // How many it takes for everyone to meet everyone.
  const matchesForAll = (byPairs ? expected / 2 : expected) - 1
  const matchesPerPlayer = matchesOverride ?? defaultMatches
  const totalRounds = computeTotalRounds(expected, courts, matchesPerPlayer, finalRound)
  const config: PozoConfig = {
    format,
    courts,
    matchesPerPlayer,
    totalDurationMin,
    warmupMin,
    warmupIncludedInTotal: warmupIncluded,
    algorithm,
    allowRepeatPairs,
    finalRound,
  }

  const repeated = repeatedNames(slots)
  const timeError = warmupIncluded && warmupMin >= totalDurationMin

  const issue = ((): PozoIssue | null => {
    if (half) {
      return { field: "players", message: `A la pareja ${half.index + 1} le falta un jugador` }
    }
    if (missing > 0) {
      const who = byPairs
        ? count(missing, "pareja", "parejas")
        : count(missing, "jugador", "jugadores")
      return {
        field: "players",
        message: `${missing === 1 ? "Falta" : "Faltan"} ${who} para llenar ${courts} canchas`,
      }
    }
    if (repeated.size > 0) {
      const names = [...repeated].map(
        (key) => chosen.find((s) => normalizeName(s.name) === key)!.name,
      )
      return { field: "repeated", message: `Hay nombres repetidos: ${nameList.format(names)}` }
    }
    if (timeError) {
      return { field: "time", message: "El calentamiento no deja tiempo para jugar" }
    }
    if (!name.trim()) return { field: "name", message: "Falta el nombre del pozo" }
    return null
  })()

  function changeFormat(next: PozoFormat) {
    if (next === format) return
    setFormat(next)
    // The default match count means something else per format.
    setMatchesOverride(null)
    setFinalRound(next === "parejas")
    // Snake puts a strong player with a weak one: nothing to do when the
    // partners are settled.
    if (next === "parejas" && algorithm === "snake") setAlgorithm("balanced")
  }

  return {
    name,
    setName,
    group,
    setGroup,
    format,
    byPairs,
    changeFormat,
    slots,
    chosen,
    playing,
    places,
    half,
    missing,
    resting,
    repeated,
    addPlayer: (player: PlayerSelection) =>
      setSlots((curr) => setPlayer(curr, nextSlot(curr, byPairs), player)),
    setPlayer: (index: number, player: PlayerSelection) =>
      setSlots((curr) => setPlayer(curr, index, player)),
    removePlayer: (index: number) => setSlots((curr) => removePlayer(curr, index, byPairs)),
    removePair: (pair: number) => setSlots((curr) => removePair(curr, pair)),
    fillWithTestPlayers: (roster: PlayerRecord[]) => {
      const length = byPairs ? slots.length + (slots.length % 2) : slots.length
      setSlots(fillWithTestPlayers(slots, Math.max(places, length), roster))
    },
    /** Everyone who played another pozo, on at least as many courts. */
    repeat: (lineup: Lineup) => {
      setSlots(lineup.slots)
      setCourts(Math.max(courts, lineup.courts))
    },
    /** Back to how the players were in this render. */
    restorePlayers: () => {
      setSlots(slots)
      setCourts(courts)
    },
    config,
    setCourts,
    defaultMatches,
    matchesForAll,
    /** Back at the default number it follows the default again. */
    setMatches: (n: number) => setMatchesOverride(n === defaultMatches ? null : n),
    setTotalDurationMin,
    setWarmupMin,
    setWarmupIncluded,
    timeError,
    setAlgorithm,
    setAllowRepeatPairs,
    setFinalRound,
    totalRounds,
    matchDurationMin: computeMatchDurationMin(config, totalRounds),
    issue,
  }
}

export type PozoFormState = ReturnType<typeof usePozoForm>
