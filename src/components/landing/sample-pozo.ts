import type { PlayerStanding } from "@/lib/pozo/types"

// One made-up pozo for all the pictures of the landing page: 8 players on 2
// courts, 7 rounds. The figures add up, from the scores to the podium.

type Pair = [string, string]

export type SampleMatch = {
  court: number
  teams: [Pair, Pair]
  games: [number, number]
}

export const PLAYERS = [
  "Caro Sosa",
  "Juan Ruiz",
  "Vale Núñez",
  "Lucía Gómez",
  "Flor Díaz",
  "Martín Pérez",
  "Sofi Herrera",
  "Agus Romero",
]

/** The third of the seven. */
export const ROUND: [SampleMatch, SampleMatch] = [
  {
    court: 1,
    teams: [
      ["Caro Sosa", "Juan Ruiz"],
      ["Agus Romero", "Flor Díaz"],
    ],
    games: [6, 3],
  },
  {
    court: 2,
    teams: [
      ["Lucía Gómez", "Sofi Herrera"],
      ["Vale Núñez", "Martín Pérez"],
    ],
    games: [4, 6],
  },
]

/** Who plays with Caro, round by round. */
export const PARTNERS = [
  "Vale Núñez",
  "Lucía Gómez",
  "Juan Ruiz",
  "Agus Romero",
  "Flor Díaz",
  "Martín Pérez",
  "Sofi Herrera",
]

/** After that third round. */
export const STANDINGS = [
  { name: "Vale Núñez", played: 3, difference: 7, games: 18 },
  { name: "Caro Sosa", played: 3, difference: 6, games: 17 },
  { name: "Juan Ruiz", played: 3, difference: 2, games: 15 },
  { name: "Flor Díaz", played: 3, difference: 0, games: 14 },
  { name: "Lucía Gómez", played: 3, difference: -3, games: 13 },
  { name: "Martín Pérez", played: 3, difference: -3, games: 13 },
  { name: "Sofi Herrera", played: 3, difference: -3, games: 13 },
  { name: "Agus Romero", played: 3, difference: -6, games: 11 },
]

/** After the last one. */
export const PODIUM: PlayerStanding[] = [
  standing("Vale Núñez", { won: 5, tied: 0, games: 37, against: 28 }),
  standing("Juan Ruiz", { won: 4, tied: 2, games: 36, against: 30 }),
  standing("Caro Sosa", { won: 5, tied: 0, games: 35, against: 28 }),
]

function standing(
  name: string,
  { won, tied, games, against }: { won: number; tied: number; games: number; against: number },
): PlayerStanding {
  return {
    player: { id: name, name },
    matchesPlayed: 7,
    matchesWon: won,
    matchesTied: tied,
    matchesLost: 7 - won - tied,
    gamesWon: games,
    gamesLost: against,
    gamesDiff: games - against,
    points: won * 3 + tied,
  }
}
