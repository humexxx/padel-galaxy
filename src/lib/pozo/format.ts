import type { Pair, PlayerStanding, Pozo, PozoConfig, PozoFormat } from "./types"

export const FORMAT_LABELS: Record<PozoFormat, string> = {
  americano: "Americano",
  parejas: "Por parejas",
}

export const FORMAT_DESCRIPTIONS: Record<PozoFormat, string> = {
  americano: "Cada uno se anota solo y la pareja cambia en cada ronda.",
  parejas: "Las parejas quedan fijas y juegan contra las demás parejas.",
}

export function formatOf(config: Pick<PozoConfig, "format">): PozoFormat {
  return config.format ?? "americano"
}

/** The fixed pairs of a "parejas" pozo, or null for an americano. */
export function teamsOf(pozo: Pick<Pozo, "config" | "teams">): Pair[] | null {
  if (formatOf(pozo.config) !== "parejas") return null
  return pozo.teams && pozo.teams.length > 0 ? pozo.teams : null
}

/** "8 jugadores" or, for a pozo by pairs, "4 parejas". */
export function pozoSizeLabel(pozo: Pick<Pozo, "config" | "teams" | "players">): string {
  const teams = teamsOf(pozo)
  if (teams) return `${teams.length} ${teams.length === 1 ? "pareja" : "parejas"}`
  return `${pozo.players.length} jugadores`
}

/** "Ana" for an americano row, "Ana / Beto" for a pair's row. */
export function standingName(s: Pick<PlayerStanding, "player" | "partner">): string {
  return s.partner ? `${s.player.name} / ${s.partner.name}` : s.player.name
}
