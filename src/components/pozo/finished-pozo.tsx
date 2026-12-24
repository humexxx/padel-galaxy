import * as React from "react"
import { Link } from "react-router"

import { PageContainer } from "@/components/page-container"
import { AddIcon, TrophyIcon } from "@/components/icons"
import { longDate } from "@/components/pozo/group-chart-data"
import { MatchRow } from "@/components/pozo/match-row"
import { Podium } from "@/components/pozo/podium"
import { PozoHeader } from "@/components/pozo/pozo-header"
import { StandingsTable } from "@/components/pozo/standings-table"
import { useGhostTapGuard } from "@/components/pozo/use-ghost-tap-guard"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { List, ListSection } from "@/components/ui/list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabSwipe } from "@/components/ui/use-tab-swipe"
import { useAuth } from "@/contexts/auth-context"
import { finalCourtLabel, finalRoundIndex, pozoSizeLabel } from "@/lib/pozo/format"
import {
  computePozoStandings,
  finalRoundOrder,
  rankStandings,
  type StandingsSort,
} from "@/lib/pozo/standings"
import type { Pozo } from "@/lib/pozo/types"

const TABS = ["standings", "matches"] as const
type Tab = (typeof TABS)[number]

type Props = {
  pozo: Pozo
  onChangeGroup?: (groupId: string | undefined) => void
}

export function FinishedPozo({ pozo, onChangeGroup }: Props) {
  const { isAdmin } = useAuth()
  const standings = React.useMemo(() => computePozoStandings(pozo), [pozo])
  const decided = React.useMemo(() => finalRoundOrder(pozo), [pozo])
  const finalIndex = finalRoundIndex(pozo)
  // Sort is lifted here so the podium follows the user's choice in the table.
  const [sort, setSort] = React.useState<StandingsSort>("games")
  const podiumStandings = React.useMemo(
    () => rankStandings(standings, sort, pozo.matches, decided),
    [standings, sort, pozo.matches, decided],
  )
  const playerById = React.useMemo(
    () => new Map(pozo.players.map((p) => [p.id, p])),
    [pozo.players],
  )
  const rounds = React.useMemo(
    () =>
      Array.from({ length: pozo.totalRounds }, (_, round) => ({
        round,
        matches: pozo.matches.filter((m) => m.round === round).sort((a, b) => a.court - b.court),
      })).filter((r) => r.matches.length > 0),
    [pozo.matches, pozo.totalRounds],
  )
  // Closed before anyone typed a result: whoever comes first alphabetically
  // didn't win anything.
  const played = pozo.matches.some((m) => m.gamesA !== null && m.gamesB !== null)
  useConfetti(pozo, played)

  const [tab, setTab] = React.useState<Tab>("standings")
  const swipe = useTabSwipe({ value: tab, values: TABS, onChange: setTab })
  // The button that finishes is where the names of the table come up.
  const [justFinished] = React.useState(() => Date.now() - (pozo.finishedAt ?? 0) < 5000)
  const { guard } = useGhostTapGuard("finished", { arrivalMs: justFinished ? 1100 : undefined })

  return (
    <PageContainer {...guard}>
      <PozoHeader
        pozo={pozo}
        subtitle={`${longDate(pozo.finishedAt ?? pozo.createdAt)} · ${pozoSizeLabel(pozo)}`}
        onChangeGroup={onChangeGroup}
      />

      {played ? (
        <section
          aria-label="Podio"
          className="overflow-hidden rounded-[28px] bg-card px-4 pt-6 text-card-foreground"
        >
          <Podium standings={podiumStandings} />
        </section>
      ) : (
        <EmptyState icon={TrophyIcon} title="Sin resultados" className="py-6">
          Este pozo se terminó antes de cargar un partido.
        </EmptyState>
      )}

      <Tabs value={tab} onValueChange={(next: Tab) => setTab(next)} className="gap-4">
        <TabsList>
          <TabsTrigger value="standings">Posiciones</TabsTrigger>
          <TabsTrigger value="matches">Partidos</TabsTrigger>
        </TabsList>
        <div {...swipe}>
          <TabsContent value="standings">
            <StandingsTable
              standings={standings}
              matches={pozo.matches}
              sort={sort}
              onSortChange={setSort}
              decided={decided}
            />
          </TabsContent>
          <TabsContent value="matches" className="space-y-6">
            {rounds.map(({ round, matches }) => (
              <ListSection
                key={round}
                title={round === finalIndex ? "Ronda final" : `Ronda ${round + 1}`}
              >
                <List>
                  {matches.map((m) => (
                    <MatchRow
                      key={m.id}
                      match={m}
                      playerById={playerById}
                      label={round === finalIndex ? finalCourtLabel(pozo, m.court) : undefined}
                    />
                  ))}
                </List>
              </ListSection>
            ))}
          </TabsContent>
        </div>
      </Tabs>

      {isAdmin && (
        <div className="flex justify-center">
          <Button asChild variant="secondary">
            <Link to="/pozos/nuevo">
              <AddIcon />
              Crear otro pozo
            </Link>
          </Button>
        </div>
      )}
    </PageContainer>
  )
}

/** How recent a finish still feels like news. */
const CELEBRATE_MS = 5 * 60_000

/** Two bursts from the corners as the winner steps up. Only for a pozo that
 *  just ended: looking up an old one in Historial isn't a celebration. */
function useConfetti({ id, finishedAt }: Pozo, played: boolean) {
  React.useEffect(() => {
    if (!played || !finishedAt || Date.now() - finishedAt > CELEBRATE_MS) return
    let cancelled = false
    const timeouts: number[] = []
    void import("canvas-confetti").then(({ default: confetti }) => {
      if (cancelled) return
      const fire = (x: number, angle: number) =>
        void confetti({
          particleCount: 80,
          spread: 70,
          startVelocity: 55,
          origin: { x, y: 0.85 },
          angle,
          ticks: 200,
          scalar: 0.9,
          colors: ["#4285f4", "#ea4335", "#fbbc04", "#34a853"],
          disableForReducedMotion: true,
        })
      timeouts.push(
        window.setTimeout(() => fire(0.15, 60), 350),
        window.setTimeout(() => fire(0.85, 120), 500),
        window.setTimeout(() => fire(0.5, 90), 900),
      )
    })
    return () => {
      cancelled = true
      for (const t of timeouts) window.clearTimeout(t)
    }
  }, [id, finishedAt, played])
}
