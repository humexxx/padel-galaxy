import { firstName, isFilled } from "@/components/pozo/form/slots"
import { count, type PozoFormState } from "@/components/pozo/form/use-pozo-form"

const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })

/** "5 de 8" while there are places left, then how many they are. */
export function progress({ byPairs, chosen, playing, places }: PozoFormState): string {
  const [n, total] = byPairs ? [playing.length / 2, places / 2] : [chosen.length, places]
  return n < total ? `${n} de ${total}` : String(n)
}

/** Everyone is in: how they fit on the courts. */
export function playersSummary({ byPairs, playing, resting, config }: PozoFormState): string {
  const size = byPairs
    ? count(playing.length / 2, "pareja", "parejas")
    : count(playing.length, "jugador", "jugadores")
  return resting > 0
    ? `${size}, ${count(resting, "descansa", "descansan")} en cada ronda`
    : `${size} en ${config.courts} canchas`
}

/** What to do next in the picker, where the count is already in view. */
export function pickerHint({ half, missing, resting, config }: PozoFormState): string {
  if (half) {
    return `¿Con quién juega ${firstName(half.players.find(isFilled)!)}?`
  }
  if (missing > 0) {
    return `${missing === 1 ? "Falta" : "Faltan"} ${missing} para llenar ${config.courts} canchas`
  }
  if (resting > 0) return `${count(resting, "descansa", "descansan")} en cada ronda`
  return `Llenan ${config.courts} canchas`
}

/** What the number of matches means. With more people than places, the default
 *  isn't enough for everyone to meet everyone. */
export function matchesHint(form: PozoFormState): string {
  const { byPairs, defaultMatches, matchesForAll } = form
  const { matchesPerPlayer } = form.config
  if (matchesPerPlayer === matchesForAll) {
    return byPairs ? "Todas contra todas" : "Todos con todos"
  }
  if (matchesPerPlayer !== defaultMatches && defaultMatches !== matchesForAll) {
    return `Sugeridos: ${defaultMatches}`
  }
  return `Con ${matchesForAll}, ${byPairs ? "todas contra todas" : "todos con todos"}`
}

/** What all the numbers come to: "7 rondas · 14 partidos de 12,1 min". */
export function scheduleSummary({ config, totalRounds, matchDurationMin }: PozoFormState): string {
  const rounds = count(totalRounds, "ronda", "rondas")
  const matches = count(totalRounds * config.courts, "partido", "partidos")
  const length = matchDurationMin > 0 ? ` de ${decimal.format(matchDurationMin)} min` : ""
  return `${rounds}${config.finalRound ? " con la final" : ""} · ${matches}${length}`
}
