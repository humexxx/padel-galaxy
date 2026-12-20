import * as React from "react"
import { Link, useNavigate } from "react-router"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlagIcon,
  FolderIcon,
  PlayIcon,
  RotateCcwIcon,
  Trophy,
  WandSparklesIcon,
} from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { toast } from "sonner"

import { useAuth } from "@/contexts/auth-context"
import { useGroups } from "@/hooks/use-groups"
import { ActionBar } from "@/components/action-bar"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { ResponsiveCombo } from "@/components/ui/responsive-combo"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Heading, Text } from "@/components/ui/typography"
import { PageContainer } from "@/components/page-container"
import { MatchCard } from "@/components/pozo/match-card"
import { Podium } from "@/components/pozo/podium"
import { PozoStatusBadge } from "@/components/pozo/status-badge"
import { PozoTimer } from "@/components/pozo/pozo-timer"
import { StandingsTable } from "@/components/pozo/standings-table"
import {
  advanceRound,
  beginPlay,
  computeRoundEndsAt,
  finishPozo,
  getCurrentMatches,
  isRoundComplete,
  recordMatchResult,
  startPozo,
} from "@/lib/pozo/factory"
import { finalCourtLabel, finalRoundIndex, pozoSizeLabel, teamsOf } from "@/lib/pozo/format"
import {
  computePozoStandings,
  finalRoundOrder,
  rankStandings,
  type StandingsSort,
} from "@/lib/pozo/standings"
import type { Match, Pozo } from "@/lib/pozo/types"
import { syncGroupParticipants } from "@/lib/groups"
import { fillMissingScores } from "@/lib/storage"
import { normalizeName } from "@/lib/players"
import { cn } from "@/lib/utils"

type UpdaterFn = (current: Pozo) => Pozo

type Props = {
  pozo: Pozo
  onUpdate: (updater: UpdaterFn) => void
}

export function PozoView({ pozo, onUpdate }: Props) {
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  // A non-owner non-admin participant can read the pozo (firestore.rules
  // expose it via `linkedUids`) but the rules reject any write. Mirror
  // that here so the UI never offers controls that would fail.
  const canEdit = isAdmin || pozo.ownerId === user?.uid
  const playerById = React.useMemo(
    () => new Map(pozo.players.map((p) => [p.id, p])),
    [pozo.players],
  )
  const roundComplete = isRoundComplete(pozo)
  const pendingResults = getCurrentMatches(pozo).filter(
    (m) => m.gamesA === null || m.gamesB === null,
  ).length
  const standings = React.useMemo(() => computePozoStandings(pozo), [pozo])
  const decided = React.useMemo(() => finalRoundOrder(pozo), [pozo])
  const finalIndex = finalRoundIndex(pozo)
  const isLastRound = pozo.currentRound + 1 >= pozo.totalRounds

  // Independent UI state: which round is currently DISPLAYED. Defaults to the
  // active round and follows it forward as the pozo advances, but the user can
  // navigate back to fix scores. Never goes past currentRound (future rounds
  // don't exist yet).
  const [viewedRound, setViewedRound] = React.useState(pozo.currentRound)
  React.useEffect(() => {
    setViewedRound(pozo.currentRound)
  }, [pozo.currentRound])
  const safeViewed = Math.min(viewedRound, pozo.currentRound)
  const viewedMatches = pozo.matches.filter((m) => m.round === safeViewed)
  const isViewingCurrent = safeViewed === pozo.currentRound

  // Stable identity so memoized MatchCards don't bust their cache on every
  // parent render. `onUpdate` from `usePozo` is itself dep-less (reads from
  // a ref), so this callback is too.
  //
  // MUST stay above the early-return branches below — otherwise the hook
  // count changes when `pozo.status` transitions from "draft" → "warmup"
  // (when the user clicks "Empezar"), which trips the Rules of Hooks
  // check and crashes with "Rendered more hooks than during the previous
  // render."
  const recordResult = React.useCallback(
    (matchId: string, gamesA: number, gamesB: number) => {
      // Auto-save lives in MatchCard now (with its own ephemeral indicator),
      // so we don't toast on every keystroke. The card shows "Guardando…" /
      // "Guardado" briefly above the score inputs.
      onUpdate((p) => recordMatchResult(p, matchId, gamesA, gamesB))
    },
    [onUpdate],
  )

  // Moving a pozo into a group has to carry its linked players into the
  // group's participants too, or they keep reading the pozo but lose the
  // group (Grupos tab, the Historial group column, the group page).
  function changeGroup(groupId: string | undefined) {
    onUpdate((p) => ({ ...p, groupId }))
    const linked = pozo.linkedUids ?? []
    if (groupId && linked.length > 0) {
      syncGroupParticipants(groupId, linked).catch((err) =>
        console.error("group participants sync failed:", err),
      )
    }
  }
  const onChangeGroup = canEdit ? changeGroup : undefined

  if (pozo.status === "draft") {
    return (
      <PozoDraftView
        pozo={pozo}
        canEdit={canEdit}
        onStart={() => onUpdate((p) => startPozo(p))}
        onBack={() => navigate("/pozos")}
        onChangeGroup={onChangeGroup}
      />
    )
  }

  if (pozo.status === "finished") {
    return (
      <FinishedView
        pozo={pozo}
        onBack={() => navigate("/pozos")}
        onChangeGroup={onChangeGroup}
      />
    )
  }

  const warmupActive = pozo.status === "warmup" && pozo.warmupEndsAt !== null
  const warmupEndsAt = pozo.warmupEndsAt ?? 0
  const endsAt = pozo.endsAt ?? 0
  // Per-match countdown for the round in play. Null on legacy pozos started
  // before `roundStartedAt` existed — those keep the whole-pozo clock big.
  const roundEndsAt = computeRoundEndsAt(pozo)

  function handleNextRound() {
    onUpdate((p) => advanceRound(p))
  }

  function handleFinishEarly() {
    onUpdate((p) => finishPozo(p))
    toast.success("Pozo cerrado")
  }

  /**
   * Admin shortcut: fill any unscored match in the current round with random
   * scores 0-7 (and never a tie). Chains all updates inside one onUpdate so
   * Firestore gets a single write.
   */
  function fillRoundRandomly() {
    fillMissingScores(pozo.id, pozo.currentRound, () => {
      const a = Math.floor(Math.random() * 8)
      let b = Math.floor(Math.random() * 8)
      if (a === b) b = (b + 1) % 8
      return [a, b]
    }).catch((err) => {
      console.error("fillMissingScores failed:", err)
      toast.error("No se pudieron cargar los resultados. Revisá la conexión.")
    })
  }

  return (
    <PageContainer>
      <PozoHeader
        pozo={pozo}
        onFinish={handleFinishEarly}
        showFinish={canEdit}
        onChangeGroup={onChangeGroup}
      />

      {/* Single timer instance: keep it mounted across warmup → play so
          framer-motion's layout can interpolate the size change AND Tailwind's
          transition-colors can animate the amber → emerald swap on the same
          DOM node. */}
      <PozoTimer
        label={
          warmupActive
            ? "Calentamiento"
            : roundEndsAt !== null
              ? pozo.currentRound === finalIndex
                ? "Ronda final"
                : `Partido · Ronda ${pozo.currentRound + 1} de ${pozo.totalRounds}`
              : "Pozo en juego"
        }
        endsAt={warmupActive ? warmupEndsAt : (roundEndsAt ?? endsAt)}
        variant={warmupActive ? "warmup" : "play"}
        size={warmupActive ? "large" : "default"}
        secondary={
          !warmupActive && roundEndsAt !== null
            ? { label: "Pozo", endsAt }
            : undefined
        }
        alarm
      />
      <AnimatePresence>
        {warmupActive && canEdit && (
          <motion.div
            key="empezar"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <Button
              size="lg"
              onClick={() => onUpdate((p) => beginPlay(p))}
              className="w-full"
            >
              <PlayIcon className="size-5" />
              Empezar a jugar
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!warmupActive && (
          <motion.div
            key="play-controls"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, delay: 0.05, ease: "easeOut" }}
            className="space-y-4"
          >
      <Tabs defaultValue="matches" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="matches">Partidos</TabsTrigger>
          <TabsTrigger value="standings">Posiciones</TabsTrigger>
        </TabsList>

        <TabsContent value="matches" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setViewedRound((r) => Math.max(0, r - 1))}
              disabled={safeViewed === 0}
              aria-label="Ronda anterior"
              // Tapped mid-pozo, courtside, often one-handed: 44px is
              // Apple's minimum and the icon-size default (32px) missed it.
              className="size-11 sm:size-9"
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <div className="text-center">
              <p className="text-sm font-medium">
                {safeViewed === finalIndex
                  ? "Ronda final"
                  : `Ronda ${safeViewed + 1} de ${pozo.totalRounds}`}
              </p>
              {!isViewingCurrent && (
                <button
                  type="button"
                  onClick={() => setViewedRound(pozo.currentRound)}
                  className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Volver a la ronda actual
                </button>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setViewedRound((r) => Math.min(pozo.currentRound, r + 1))}
              disabled={safeViewed >= pozo.currentRound}
              aria-label="Ronda siguiente"
              // Tapped mid-pozo, courtside, often one-handed: 44px is
              // Apple's minimum and the icon-size default (32px) missed it.
              className="size-11 sm:size-9"
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
          <RoundProgress current={pozo.currentRound} total={pozo.totalRounds} />
          {warmupActive && isViewingCurrent ? (
            <div className="rounded-lg border border-dashed bg-muted/30 px-6 py-10 text-center">
              <Text variant="muted">
                Los partidos aparecen al terminar el calentamiento.
              </Text>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {viewedMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  playerById={playerById}
                  onSubmit={recordResult}
                  readOnly={pozo.status !== "playing" || !canEdit}
                  title={safeViewed === finalIndex ? finalCourtLabel(pozo, m.court) : undefined}
                />
              ))}
            </div>
          )}
          {/* Kept mounted once the round is complete (just disabled and
              hidden): unmounting it shortened the page right as the last
              score saved, often with the keyboard still up, which is the
              moment iOS mis-places the bottom bars. */}
          {isViewingCurrent && canEdit && isAdmin && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={fillRoundRandomly}
              disabled={roundComplete}
              aria-hidden={roundComplete || undefined}
              tabIndex={roundComplete ? -1 : undefined}
              title="Cargar scores al azar en los partidos sin resultado (admin)"
              className={cn("w-full sm:w-auto", roundComplete && "invisible")}
            >
              <WandSparklesIcon className="size-4" />
              Resultados al azar
            </Button>
          )}
          {isViewingCurrent && canEdit && (
            <ActionBar>
              {pozo.status === "playing" && (
                // Always rendered so the bar keeps its height when the
                // round completes.
                <p className="text-center text-xs text-muted-foreground sm:mr-auto" aria-live="polite">
                  {roundComplete
                    ? "Ronda completa"
                    : pendingResults === 1
                      ? "Falta 1 resultado para avanzar"
                      : `Faltan ${pendingResults} resultados para avanzar`}
                </p>
              )}
              {!isLastRound ? (
                <Button
                  size="lg"
                  disabled={!roundComplete || pozo.status === "warmup"}
                  onClick={handleNextRound}
                >
                  {pozo.currentRound + 1 === finalIndex ? "Ir a la final" : "Siguiente ronda"}
                  <ArrowRightIcon />
                </Button>
              ) : (
                <Button size="lg" disabled={!roundComplete} onClick={handleNextRound}>
                  Finalizar pozo
                  <Trophy />
                </Button>
              )}
            </ActionBar>
          )}
        </TabsContent>

        <TabsContent value="standings" className="space-y-4">
          <StandingsTable standings={standings} matches={pozo.matches} decided={decided} />
        </TabsContent>
      </Tabs>
          </motion.div>
        )}
      </AnimatePresence>
    </PageContainer>
  )
}

function PozoHeader({
  pozo,
  onFinish,
  showFinish,
  onChangeGroup,
}: {
  pozo: Pozo
  onFinish?: () => void
  showFinish?: boolean
  onChangeGroup?: (groupId: string | undefined) => void
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <Button asChild variant="ghost" size="icon" aria-label="Volver" className="shrink-0">
          <Link to="/pozos">
            <ArrowLeftIcon className="size-4" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Heading level="h1" className="break-words">{pozo.name}</Heading>
            <PozoStatusBadge status={pozo.status} />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Text variant="muted">
              {pozoSizeLabel(pozo)} · {pozo.config.courts} canchas ·{" "}
              {pozo.totalRounds} {pozo.totalRounds === 1 ? "ronda" : "rondas"}
            </Text>
            {onChangeGroup && (
              <>
                <span aria-hidden className="text-muted-foreground">·</span>
                <GroupBadge groupId={pozo.groupId} onChange={onChangeGroup} />
              </>
            )}
          </div>
        </div>
      </div>
      {showFinish && onFinish && (
        <Dialog>
          <DialogTrigger render={<Button variant="outline" size="sm" className="shrink-0" />}>
            <FlagIcon className="size-4" />
            <span className="hidden sm:inline">Finalizar</span>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>¿Finalizar el pozo ahora?</DialogTitle>
              <DialogDescription>
                Vas a saltar al podio con los resultados cargados hasta el momento.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={onFinish}>
                <Trophy className="size-4" />
                Sí, ver resultados
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function PozoDraftView({
  pozo,
  onStart,
  onBack,
  onChangeGroup,
  canEdit = true,
}: {
  pozo: Pozo
  onStart: () => void
  onBack: () => void
  /** Optional: omitted when the viewer can't edit the pozo (read-only view). */
  onChangeGroup?: (groupId: string | undefined) => void
  /** Whether the viewer can start the pozo. Defaults to true for backward
   *  compat with the admin path. */
  canEdit?: boolean
}) {
  return (
    <PageContainer>
      <PozoHeader pozo={pozo} onChangeGroup={onChangeGroup} />
      <Card>
        <CardContent className="space-y-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            {canEdit
              ? "Tu pozo está listo para arrancar."
              : "Cuando el admin lo arranque vas a poder seguirlo desde acá."}
          </p>
          <div className="grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
            <Stat label="Calentamiento" value={`${pozo.config.warmupMin} min`} />
            <Stat label="Duración" value={`${pozo.config.totalDurationMin} min`} />
            <Stat
              label="Rondas"
              value={finalRoundIndex(pozo) === null ? pozo.totalRounds : `${pozo.totalRounds - 1} + final`}
            />
            <Stat label="Partidos" value={pozo.totalRounds * pozo.config.courts} />
          </div>
          <TeamsList pozo={pozo} />
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
            <Button variant="outline" onClick={onBack}>
              Volver
            </Button>
            {canEdit && (
              <Button onClick={onStart}>
                <PlayIcon className="size-5" />
                Comenzar pozo
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  )
}

function FinishedView({
  pozo,
  onBack,
  onChangeGroup,
}: {
  pozo: Pozo
  onBack: () => void
  /** Optional: omitted when the viewer can't edit the pozo (read-only view). */
  onChangeGroup?: (groupId: string | undefined) => void
}) {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  // Memoized — `sortStandings` re-runs when sort changes and would otherwise
  // recompute `standings` from scratch every render (FinishedView re-renders
  // on the `setSort` flip and on every confetti effect tick).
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
  // Pre-group matches by round so the renderer below is O(N) instead of
  // O(rounds × matches). With 10 rounds × 40 matches the old code did 400
  // filter iterations every render; this builds the map once.
  const matchesByRound = React.useMemo(() => {
    const map = new Map<number, Match[]>()
    for (const m of pozo.matches) {
      const list = map.get(m.round)
      if (list) list.push(m)
      else map.set(m.round, [m])
    }
    return map
  }, [pozo.matches])

  // Celebrate once when the FinishedView mounts. Idempotent per pozo via the
  // pozo id in the dep array — re-mounting the same pozo doesn't re-fire.
  React.useEffect(() => {
    let cancelled = false
    // Track timeouts at the effect scope (not inside .then()) so the cleanup
    // can actually clear them. The cleanup returned from a promise callback
    // is dropped by React, so any setTimeout queued inside .then() must be
    // mirrored here to be cancellable.
    const timeouts: number[] = []
    void import("canvas-confetti").then((mod) => {
      if (cancelled) return
      const confetti = mod.default
      // Two-burst pattern: one from the bottom-left, one from the bottom-right,
      // both angled upward toward the center. Synced with the podium animation
      // so confetti peaks as the 1st-place bar rises.
      const fire = (originX: number, angle: number) =>
        confetti({
          particleCount: 80,
          spread: 70,
          startVelocity: 55,
          origin: { x: originX, y: 0.85 },
          angle,
          ticks: 200,
          scalar: 0.9,
          colors: ["#fbbf24", "#a3a3a3", "#fb923c", "#6366f1", "#10b981"],
        })
      timeouts.push(
        window.setTimeout(() => fire(0.15, 60), 350),
        window.setTimeout(() => fire(0.85, 120), 500),
        window.setTimeout(() => fire(0.5, 90), 900),
      )
    })
    return () => {
      cancelled = true
      for (const id of timeouts) window.clearTimeout(id)
    }
  }, [pozo.id])

  return (
    <PageContainer>
      <PozoHeader pozo={pozo} onChangeGroup={onChangeGroup} />
      <Card className="overflow-hidden border-primary/20 bg-gradient-to-b from-primary/10 to-transparent">
        <CardContent className="space-y-6 py-8">
          <div className="text-center">
            <Trophy className="mx-auto size-9 text-primary" />
            <Heading level="h3" as="h2" className="mt-2">Resultados finales</Heading>
            <Text variant="muted">
              {pozoSizeLabel(pozo)} · {pozo.matches.filter((m) => m.gamesA !== null).length}{" "}
              partidos jugados
            </Text>
          </div>
          <Podium standings={podiumStandings} />
        </CardContent>
      </Card>

      <Tabs defaultValue="standings" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="standings">Posiciones</TabsTrigger>
          <TabsTrigger value="matches">Partidos</TabsTrigger>
        </TabsList>
        <TabsContent value="standings">
          <StandingsTable
            standings={standings}
            matches={pozo.matches}
            sort={sort}
            onSortChange={setSort}
            decided={decided}
          />
        </TabsContent>
        <TabsContent value="matches" className="space-y-4">
          {Array.from({ length: pozo.totalRounds }).map((_, roundIndex) => {
            const matches = matchesByRound.get(roundIndex) ?? []
            if (matches.length === 0) return null
            return (
              <div key={roundIndex} className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                  {roundIndex === finalIndex ? "Ronda final" : `Ronda ${roundIndex + 1}`}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {matches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      playerById={playerById}
                      onSubmit={() => undefined}
                      readOnly
                      title={roundIndex === finalIndex ? finalCourtLabel(pozo, m.court) : undefined}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </TabsContent>
      </Tabs>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {isAdmin && (
          <Button variant="outline" onClick={() => navigate("/pozos/nuevo")}>
            <RotateCcwIcon className="size-4" />
            Crear otro pozo
          </Button>
        )}
        <Button onClick={onBack}>Volver a pozos</Button>
      </div>
    </PageContainer>
  )
}

function RoundProgress({ current, total }: { current: number; total: number }) {
  const pct = total === 0 ? 0 : ((current + 1) / total) * 100
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Ronda {current + 1} de {total}
        </span>
        <span className="tabular-nums">{Math.round(pct)}%</span>
      </div>
      <Progress value={pct} />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md border bg-card px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-base font-semibold tabular-nums">{value}</p>
    </div>
  )
}

/**
 * Clickable badge that shows the pozo's current group (or "Sin grupo") and
 * opens a popover to change it. Lists the owner's existing groups + a "Sin
 * grupo" option to detach.
 */
function GroupBadge({
  groupId,
  onChange,
}: {
  groupId: string | undefined
  onChange: (groupId: string | undefined) => void
}) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const { groups } = useGroups()
  const current = groupId ? groups.find((g) => g.id === groupId) : null
  const filtered = React.useMemo(() => {
    const q = normalizeName(search)
    return q ? groups.filter((g) => g.nameLower.includes(q)) : groups
  }, [groups, search])

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setSearch("")
  }

  function pick(nextId: string | undefined) {
    handleOpenChange(false)
    if (nextId === (groupId ?? undefined)) return
    onChange(nextId)
    toast.success(nextId ? "Grupo actualizado" : "Pozo sin grupo")
  }

  return (
    <ResponsiveCombo
      open={open}
      onOpenChange={handleOpenChange}
      title="Grupo del pozo"
      popoverClassName="w-64"
      trigger={
        <button
          type="button"
          aria-label={`Cambiar grupo (${current?.name ?? "sin grupo"})`}
          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed border-border bg-background px-3 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground sm:min-h-0 sm:px-2 sm:py-0.5"
        >
          <FolderIcon className="size-3" />
          <span className="truncate">{current?.name ?? "Sin grupo"}</span>
          <ChevronDownIcon className="size-3" />
        </button>
      }
    >
      <Command shouldFilter={false}>
        <CommandInput
          value={search}
          onValueChange={setSearch}
          placeholder="Buscar grupo…"
        />
        <CommandList>
          {!search && (
            <CommandGroup>
              <CommandItem value="__none__" onSelect={() => pick(undefined)}>
                <span className="text-muted-foreground">Sin grupo</span>
                {!groupId && <CheckIcon className="ml-auto size-3.5" />}
              </CommandItem>
            </CommandGroup>
          )}
          {filtered.length > 0 ? (
            <>
              {!search && <CommandSeparator />}
              <CommandGroup heading="Grupos">
                {filtered.map((g) => (
                  <CommandItem key={g.id} value={g.id} onSelect={() => pick(g.id)}>
                    <FolderIcon className="size-4 text-muted-foreground" />
                    <span className="truncate">{g.name}</span>
                    {groupId === g.id && <CheckIcon className="ml-auto size-3.5" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          ) : (
            search && <CommandEmpty>Ningún grupo coincide.</CommandEmpty>
          )}
        </CommandList>
      </Command>
    </ResponsiveCombo>
  )
}

/** The fixed pairs of a pozo by pairs, so they can be checked before starting. */
function TeamsList({ pozo }: { pozo: Pozo }) {
  const teams = teamsOf(pozo)
  if (!teams) return null
  const nameOf = new Map(pozo.players.map((p) => [p.id, p.name]))
  return (
    <div className="text-left">
      <p className="mb-2 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
        Parejas
      </p>
      <ol className="grid gap-1.5 sm:grid-cols-2">
        {teams.map((t, i) => (
          <li
            key={t.playerA}
            className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm"
          >
            <span className="w-4 shrink-0 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 truncate font-medium">
              {nameOf.get(t.playerA)} / {nameOf.get(t.playerB)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
