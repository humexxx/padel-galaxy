import { isScored } from "@/components/pozo/use-score-entry"
import { computeMatchDurationMin, computeRoundEndsAt, getCurrentMatches } from "@/lib/pozo/factory"
import { finalRoundIndex } from "@/lib/pozo/format"
import type { Pozo } from "@/lib/pozo/types"

export type PozoClock = {
  warmup: boolean
  /** What the countdown is for. */
  label: string
  endsAt: number
  durationMs: number
}

/** "Ronda 2 de 11", or "Ronda final". */
export function roundLabel(pozo: Pozo): string {
  return pozo.currentRound === finalRoundIndex(pozo)
    ? "Ronda final"
    : `Ronda ${pozo.currentRound + 1} de ${pozo.totalRounds}`
}

/** The countdown a pozo is on: the same one its own page shows. */
export function pozoClock(pozo: Pozo): PozoClock {
  if (pozo.status === "warmup" && pozo.warmupEndsAt !== null) {
    return {
      warmup: true,
      label: "Calentamiento",
      endsAt: pozo.warmupEndsAt,
      durationMs: pozo.config.warmupMin * 60_000,
    }
  }
  const roundEndsAt = computeRoundEndsAt(pozo)
  // Pozos started before rounds had their own clock only know when the
  // whole pozo ends.
  if (roundEndsAt === null) {
    return {
      warmup: false,
      label: "Pozo en juego",
      endsAt: pozo.endsAt ?? 0,
      durationMs: pozo.config.totalDurationMin * 60_000,
    }
  }
  return {
    warmup: false,
    label: roundLabel(pozo),
    endsAt: roundEndsAt,
    durationMs: computeMatchDurationMin(pozo.config, pozo.totalRounds) * 60_000,
  }
}

export type PozoPending = {
  label: string
  /** It only waits for whoever runs it to go on. */
  ready: boolean
}

/** What the pozo is waiting for. Only who runs it can act on a full round. */
export function pozoPending(pozo: Pozo, canEdit: boolean, timeUp: boolean): PozoPending {
  if (pozo.status === "warmup") {
    return timeUp
      ? { label: "Listo para jugar", ready: canEdit }
      : { label: `Sigue la ronda 1 de ${pozo.totalRounds}`, ready: false }
  }
  const missing = getCurrentMatches(pozo).filter((m) => !isScored(m)).length
  if (missing > 0) {
    const label = missing === 1 ? "Falta 1 resultado" : `Faltan ${missing} resultados`
    return { label, ready: false }
  }
  if (!canEdit) return { label: "Ronda completa", ready: false }
  const next = pozo.currentRound + 1
  if (next >= pozo.totalRounds) return { label: "Listo para finalizar", ready: true }
  return {
    label: next === finalRoundIndex(pozo) ? "Lista para ir a la final" : "Lista para avanzar",
    ready: true,
  }
}

/** Longer than any round: a clock that ran out before this is not of a pozo
 *  being played but of one that nobody finished. */
const LEFT_OPEN_MS = 6 * 3_600_000

export function wasLeftOpen(pozo: Pozo, now: number): boolean {
  return now - pozoClock(pozo).endsAt > LEFT_OPEN_MS
}
