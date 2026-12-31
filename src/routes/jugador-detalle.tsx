import * as React from "react"
import { Link, Navigate, useLocation, useParams } from "react-router"

import { MergeIcon, MoreVertIcon, PersonIcon } from "@/components/icons"
import { useListSearch } from "@/components/history/use-list-search"
import { IncompleteNote, LoadProblem } from "@/components/load-problem"
import { PageContainer } from "@/components/page-container"
import type { Metric } from "@/components/player/history"
import { InviteDialog } from "@/components/player/invite-dialog"
import { MergeDialog } from "@/components/player/merge-dialog"
import { PlayerHero, PlayerHeroSkeleton } from "@/components/player/player-hero"
import { PlayerHistory, PlayerHistorySkeleton } from "@/components/player/player-history"
import { useRememberedState } from "@/hooks/use-remembered-state"
import { PageHeader } from "@/components/shell/page-header"
import { useShell } from "@/components/shell/shell-context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { EmptyState } from "@/components/ui/empty-state"
import { useAuth } from "@/contexts/auth-context"
import { useGroups } from "@/hooks/use-groups"
import { useIsMobile } from "@/hooks/use-media-query"
import { usePlayerHistory } from "@/hooks/use-player-history"
import { usePlayer } from "@/hooks/use-players"
import type { StandingsSort } from "@/lib/pozo/standings"

// From `sm` up the arrow and the menu share one cell with the player's name:
// everything in it is centred on the same line, however long the name is.
const HERO_BLOCK =
  "sm:grid sm:grid-cols-1 sm:items-center sm:*:col-start-1 sm:*:row-start-1"

export function JugadorDetallePage() {
  const { id = "" } = useParams<{ id: string }>()
  const location = useLocation()
  const { isAdmin, user } = useAuth()
  const { player, hydrated, unavailable } = usePlayer(id)
  const { groups } = useGroups()
  const [metric, setMetric] = useRememberedState<Metric>("player-metric", "games")
  // Positions always come from one of the rankings. Looking at them keeps
  // the one that was on screen.
  const [ranking, setRanking] = useRememberedState<StandingsSort>("player-ranking", "games")
  const { history, hydrated: historyHydrated, incomplete } = usePlayerHistory(id, ranking)
  const [nameVisible, setNameVisible] = React.useState(true)
  const isMobile = useIsMobile()
  // The roster is only for organizers.
  const search = useListSearch(
    isAdmin ? "/jugadores" : "/historial",
    isAdmin ? "Buscar jugadores" : "Buscar pozos",
  )
  const [merging, setMerging] = React.useState(false)

  const isSelf = Boolean(user && player?.linkedUid === user.uid)
  const from = (location.state as { from?: unknown } | null)?.from
  const back =
    typeof from === "string"
      ? from
      : isAdmin
        ? "/jugadores"
        : // Their own profile is one of the app's destinations, with nowhere
          // to go back to. Until it loads there's no telling whose it is.
          hydrated && !isSelf
          ? "/pozos"
          : undefined

  const shell = useShell()
  const hasArrow = back !== undefined && !shell?.topLevel

  function changeMetric(next: Metric) {
    setMetric(next)
    if (next !== "position") setRanking(next)
  }

  if (!hydrated) {
    return (
      <PageContainer>
        <div className={HERO_BLOCK}>
          <PageHeader title="Jugador" titleHidden back={back} search={search} />
          <PlayerHeroSkeleton afterArrow={hasArrow} />
        </div>
        <PlayerHistorySkeleton />
      </PageContainer>
    )
  }

  if (!player && unavailable) {
    return (
      <PageContainer>
        <PageHeader title="Jugador" back={back} search={search} />
        <LoadProblem title="No pudimos cargar a este jugador" />
      </PageContainer>
    )
  }

  // An old link to someone who is now another player.
  if (player?.mergedInto) {
    return <Navigate to={`/jugadores/${player.mergedInto}`} state={location.state} replace />
  }

  if (!player) {
    return (
      <PageContainer>
        <PageHeader title="Jugador" back={back} search={search} />
        <EmptyState
          icon={PersonIcon}
          title="No encontramos a este jugador"
          action={
            <Button asChild>
              <Link to={isAdmin ? "/jugadores" : "/pozos"}>
                {isAdmin ? "Ver jugadores" : "Ir a Pozos"}
              </Link>
            </Button>
          }
        >
          Puede que lo hayan unido con otro porque estaba duplicado.
        </EmptyState>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <div className={HERO_BLOCK}>
        {/* The rules only let organizers write to a player, so nobody else gets
            to see the menu or the invitation. */}
        <PageHeader
          title={player.name}
          titleHidden={!isMobile || nameVisible}
          back={back}
          search={search}
          actions={
            isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="ghost" size="icon" aria-label="Más opciones" />}
                >
                  <MoreVertIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuItem onClick={() => setMerging(true)}>
                    <MergeIcon />
                    Unir con otro jugador
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )
          }
        />
        <PlayerHero
          player={player}
          isSelf={isSelf}
          onNameVisibleChange={setNameVisible}
          action={isAdmin && !player.linkedUid && <InviteDialog player={player} />}
          afterArrow={hasArrow}
          beforeMenu={isAdmin}
        />
      </div>

      {incomplete && history.length > 0 && <IncompleteNote />}
      {incomplete && history.length === 0 ? (
        <LoadProblem title="No pudimos cargar los pozos" />
      ) : historyHydrated ? (
        <PlayerHistory
          relation={isSelf ? "self" : isAdmin ? "organizer" : "rival"}
          history={history}
          groups={groups}
          metric={metric}
          onMetricChange={changeMetric}
          ranking={ranking}
        />
      ) : (
        <PlayerHistorySkeleton />
      )}

      {isAdmin && <MergeDialog player={player} open={merging} onOpenChange={setMerging} />}
    </PageContainer>
  )
}
