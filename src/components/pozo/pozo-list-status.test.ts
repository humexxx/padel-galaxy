import { describe, expect, it } from "vitest"

import {
  DEFAULT_CONFIG,
  advanceRound,
  beginPlay,
  computeRoundEndsAt,
  createPozo,
  getCurrentMatches,
  recordMatchResult,
  startPozo,
} from "@/lib/pozo/factory"
import type { Pozo } from "@/lib/pozo/types"

import { pozoClock, pozoPending, roundLabel, wasLeftOpen } from "./pozo-list-status"

const START = new Date(2026, 11, 23, 20).getTime()
const MINUTE = 60_000
const HOUR = 60 * MINUTE

const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }))

function draft(): Pozo {
  return createPozo({ name: "Martes", ownerId: "o", players, config: DEFAULT_CONFIG })
}

function playing(): Pozo {
  return beginPlay(startPozo(draft(), START), START)
}

/** By pairs, with a final round after the round robin. */
function pairs(): Pozo {
  const pozo = createPozo({
    name: "Parejas",
    ownerId: "o",
    players,
    teams: [0, 2, 4, 6].map((i) => ({ playerA: players[i].id, playerB: players[i + 1].id })),
    config: { ...DEFAULT_CONFIG, format: "parejas", matchesPerPlayer: 3, finalRound: true },
  })
  return beginPlay(startPozo(pozo, START), START)
}

function scoreRound(pozo: Pozo): Pozo {
  return getCurrentMatches(pozo).reduce((p, m) => recordMatchResult(p, m.id, 6, 4), pozo)
}

function toLastRound(pozo: Pozo): Pozo {
  let p = pozo
  while (p.currentRound < p.totalRounds - 1) p = advanceRound(scoreRound(p), START)
  return p
}

describe("pozoClock", () => {
  it("counts down the warm-up first", () => {
    expect(pozoClock(startPozo(draft(), START))).toEqual({
      warmup: true,
      label: "Calentamiento",
      endsAt: START + 5 * MINUTE,
      durationMs: 5 * MINUTE,
    })
  })

  it("then the round, until the same moment as the pozo's own page", () => {
    const pozo = playing()
    const clock = pozoClock(pozo)
    expect(clock.label).toBe(`Ronda 1 de ${pozo.totalRounds}`)
    expect(clock.endsAt).toBe(computeRoundEndsAt(pozo))
    expect(clock.endsAt - START).toBeCloseTo(clock.durationMs, 0)
  })

  it("follows the whole pozo when its rounds have no clock of their own", () => {
    const pozo = { ...playing(), roundStartedAt: undefined }
    expect(pozoClock(pozo)).toMatchObject({ label: "Pozo en juego", endsAt: pozo.endsAt })
  })
})

describe("roundLabel", () => {
  it("calls the final by its name", () => {
    const pozo = pairs()
    expect(roundLabel(pozo)).toBe(`Ronda 1 de ${pozo.totalRounds}`)
    expect(roundLabel(toLastRound(pozo))).toBe("Ronda final")
  })
})

describe("pozoPending", () => {
  const pending = (pozo: Pozo, { canEdit = true, timeUp = false } = {}) =>
    pozoPending(pozo, canEdit, timeUp)

  it("says what comes after the warm-up, and when it's time", () => {
    const pozo = startPozo(draft(), START)
    expect(pending(pozo)).toEqual({
      label: `Sigue la ronda 1 de ${pozo.totalRounds}`,
      ready: false,
    })
    expect(pending(pozo, { timeUp: true })).toEqual({
      label: "Listo para jugar",
      ready: true,
    })
  })

  it("counts the results of the round that are missing", () => {
    const pozo = playing()
    expect(pending(pozo)).toEqual({ label: "Faltan 2 resultados", ready: false })
    const one = recordMatchResult(pozo, getCurrentMatches(pozo)[0].id, 6, 4)
    expect(pending(one)).toEqual({ label: "Falta 1 resultado", ready: false })
  })

  it("is ready to go on with every result in, but only for who runs it", () => {
    const full = scoreRound(playing())
    expect(pending(full)).toEqual({ label: "Lista para avanzar", ready: true })
    expect(pending(full, { canEdit: false })).toEqual({ label: "Ronda completa", ready: false })
  })

  it("names the next step at the end", () => {
    expect(pending(scoreRound(toLastRound(playing()))).label).toBe("Listo para finalizar")

    const pozo = pairs()
    let beforeFinal = pozo
    while (beforeFinal.currentRound < pozo.totalRounds - 2) {
      beforeFinal = advanceRound(scoreRound(beforeFinal), START)
    }
    expect(pending(scoreRound(beforeFinal)).label).toBe("Lista para ir a la final")
  })
})

describe("wasLeftOpen", () => {
  it("tells a round that ran long from a pozo nobody finished", () => {
    const pozo = playing()
    const { endsAt } = pozoClock(pozo)
    expect(wasLeftOpen(pozo, endsAt + HOUR)).toBe(false)
    expect(wasLeftOpen(pozo, endsAt + 7 * HOUR)).toBe(true)
  })
})
