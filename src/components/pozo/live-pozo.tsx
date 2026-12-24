import * as React from "react"
import { createPortal, flushSync } from "react-dom"
import { toast } from "sonner"

import { PageContainer } from "@/components/page-container"
import { ArrowForwardIcon, PlayArrowIcon, SportsScoreIcon, TrophyIcon } from "@/components/icons"
import { closeMatch, focusContent, scrollToTop, showMatch } from "@/components/pozo/content-scroller"
import { MatchCard, MatchPadCard } from "@/components/pozo/match-card"
import { PozoHeader } from "@/components/pozo/pozo-header"
import { PozoTimer } from "@/components/pozo/pozo-timer"
import { RoundStrip } from "@/components/pozo/round-strip"
import { ScorePad } from "@/components/pozo/score-pad"
import { StandingsTable } from "@/components/pozo/standings-table"
import { StepButton } from "@/components/pozo/step-button"
import { BLIND_TAP_MS, useGhostTapGuard } from "@/components/pozo/use-ghost-tap-guard"
import { isScored, useScoreEntry } from "@/components/pozo/use-score-entry"
import { ActionBar } from "@/components/shell/action-bar"
import { useShell } from "@/components/shell/shell-context"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabSwipe } from "@/components/ui/use-tab-swipe"
import { useAuth } from "@/contexts/auth-context"
import { useIsMobile, useMediaQuery } from "@/hooks/use-media-query"
import {
  advanceRound,
  beginPlay,
  computeMatchDurationMin,
  computeRoundEndsAt,
  recordMatchResult,
} from "@/lib/pozo/factory"
import { finalCourtLabel, finalRoundIndex, pozoSizeLabel } from "@/lib/pozo/format"
import { computePozoStandings, finalRoundOrder } from "@/lib/pozo/standings"
import type { Pozo } from "@/lib/pozo/types"
import { fillMissingScores } from "@/lib/storage"

/** Back in the round in play, "Siguiente ronda" comes up under the thumb that
 *  pressed "Volver", and closes the round for good. */
const CAME_BACK_MS = 1500
/** "Empezar a jugar" comes up under the thumb that pressed "Comenzar". */
const WARMUP_MS = 1100

const TABS = ["matches", "standings"] as const
type Tab = (typeof TABS)[number]

type Props = {
  pozo: Pozo
  canEdit: boolean
  onUpdate: (updater: (current: Pozo) => Pozo) => void
  onChangeGroup?: (groupId: string | undefined) => void
  /** Asks before finishing ahead of time. */
  onFinish?: () => void
}

/** A pozo being played: the clock, the matches of a round and the table. */
export function LivePozo({ pozo, canEdit, onUpdate, onChangeGroup, onFinish }: Props) {
  const { isAdmin } = useAuth()
  const isMobile = useIsMobile()
  // Fingers get the score pad; a mouse comes with a keyboard to type on.
  const touch = useMediaQuery("(pointer: coarse)")
  const wide = useMediaQuery("(min-width: 64rem)")

  const warmup = pozo.status === "warmup" && pozo.warmupEndsAt !== null
  const editable = pozo.status === "playing" && canEdit
  const finalIndex = finalRoundIndex(pozo)
  const isLastRound = pozo.currentRound + 1 >= pozo.totalRounds

  const playerById = React.useMemo(
    () => new Map(pozo.players.map((p) => [p.id, p])),
    [pozo.players],
  )
  const standings = React.useMemo(() => computePozoStandings(pozo), [pozo])
  const decided = React.useMemo(() => finalRoundOrder(pozo), [pozo])

  const [tab, setTab] = React.useState<Tab>("matches")
  // Follows the pozo forward, but one can go back to fix a score.
  const [viewedRound, setViewedRound] = React.useState(pozo.currentRound)
  const [cameBack, setCameBack] = React.useState(false)
  const [seenRound, setSeenRound] = React.useState(pozo.currentRound)
  if (seenRound !== pozo.currentRound) {
    setSeenRound(pozo.currentRound)
    setCameBack(false)
    setViewedRound(pozo.currentRound)
  }
  const round = Math.min(viewedRound, pozo.currentRound)
  const viewingCurrent = round === pozo.currentRound
  const matches = React.useMemo(
    () => pozo.matches.filter((m) => m.round === round).sort((a, b) => a.court - b.court),
    [pozo.matches, round],
  )
  const pending = matches.filter((m) => !isScored(m)).length

  const recordResult = React.useCallback(
    (matchId: string, gamesA: number, gamesB: number) =>
      onUpdate((p) => recordMatchResult(p, matchId, gamesA, gamesB)),
    [onUpdate],
  )
  const entry = useScoreEntry({ matches, onSubmit: recordResult })
  const active = touch && editable && (wide || tab === "matches") ? entry.active : null
  const padOpen = active !== null
  if (padOpen && cameBack) setCameBack(false)
  const [padWaits, setPadWaits] = React.useState({ count: 0, ms: 0 })
  const [scoresRest, setScoresRest] = React.useState({ count: 0, over: true })
  React.useEffect(() => {
    if (scoresRest.over) return
    const id = window.setTimeout(
      () => setScoresRest((rest) => ({ ...rest, over: true })),
      BLIND_TAP_MS,
    )
    return () => window.clearTimeout(id)
  }, [scoresRest])
  const { guard, onPadDismissed } = useGhostTapGuard(
    `${pozo.status} ${pozo.currentRound} ${round} ${padOpen}`,
    {
      cell: active ? `${active.matchId}-${active.side}` : undefined,
      correcting: active?.correcting,
      owed: entry.owed,
      onKeyDropped: (ms) => setPadWaits(({ count }) => ({ count: count + 1, ms })),
      onBlindTap: () => setScoresRest(({ count }) => ({ count: count + 1, over: false })),
    },
  )

  // The pad takes room from the matches, and so does turning the phone.
  const roundsRef = React.useRef<HTMLDivElement>(null)
  const activeMatchId = active?.matchId
  const activeSide = active?.side
  React.useEffect(() => {
    const rounds = roundsRef.current
    if (padOpen && rounds) return () => closeMatch(rounds)
  }, [padOpen])
  React.useEffect(() => {
    const content = document.getElementById("contenido")
    if (!activeMatchId || !activeSide || !content) return
    const observer = new ResizeObserver(() => {
      if (roundsRef.current) showMatch(roundsRef.current, activeMatchId, activeSide)
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [activeMatchId, activeSide])

  // The pad takes the focus when it opens. It gives it back unless the user
  // has already put it somewhere else.
  const actionRef = React.useRef<HTMLButtonElement>(null)
  const padWasOpen = React.useRef(false)
  React.useEffect(() => {
    if (padWasOpen.current && !padOpen && document.activeElement === document.body) {
      actionRef.current?.focus({ preventScroll: true })
    }
    padWasOpen.current = padOpen
  }, [padOpen])

  function closePad() {
    onPadDismissed()
    entry.close()
  }

  function showTab(next: Tab) {
    closePad()
    setTab(next)
  }
  const swipe = useTabSwipe({ value: tab, values: TABS, onChange: showTab })

  function viewRound(next: number) {
    closePad()
    setCameBack(false)
    setViewedRound(next)
  }

  function comeBack() {
    viewRound(pozo.currentRound)
    setCameBack(true)
  }

  function startEntry() {
    flushSync(() => setTab("matches"))
    if (touch) entry.start()
    else {
      const first = document.querySelector<HTMLInputElement>("[data-match] input:placeholder-shown")
      first?.focus()
    }
  }

  function begin() {
    onUpdate((p) => beginPlay(p))
    scrollToTop()
    focusContent()
  }

  function nextRound() {
    onUpdate((p) => advanceRound(p))
    setTab("matches")
    scrollToTop()
    if (isLastRound) focusContent()
  }

  /** Admin shortcut for trying things out: 0 to 7 games each, never a tie. */
  function fillRandomly() {
    fillMissingScores(pozo.id, pozo.currentRound, () => {
      const a = Math.floor(Math.random() * 8)
      const b = (a + 1 + Math.floor(Math.random() * 7)) % 8
      return [a, b]
    }).catch((err) => {
      console.error("fillMissingScores failed:", err)
      toast.error("No se pudieron cargar los resultados. Revisá la conexión.")
    })
  }

  // Null on pozos started before rounds had their own clock: those show the
  // whole pozo's instead.
  const roundEndsAt = computeRoundEndsAt(pozo)
  const endsAt = pozo.endsAt ?? 0
  const roundLabel = round === finalIndex ? "Ronda final" : `Ronda ${round + 1}`

  const rounds = (
    <div ref={roundsRef} className="space-y-3">
      {warmup ? (
        <h2 className="px-4 text-sm font-medium text-muted-foreground">Primera ronda</h2>
      ) : (
        <>
          <h2 className="sr-only">{roundLabel}</h2>
          {pozo.totalRounds > 1 && (
            <RoundStrip
              total={pozo.totalRounds}
              current={pozo.currentRound}
              viewed={round}
              finalIndex={finalIndex}
              onSelect={viewRound}
            />
          )}
        </>
      )}
      <div
        data-resting={!scoresRest.over || undefined}
        className="grid grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))] gap-2 sm:gap-3"
      >
        {matches.map((m) => {
          const title = round === finalIndex ? finalCourtLabel(pozo, m.court) : undefined
          if (!touch || !editable) {
            return (
              <MatchCard
                key={m.id}
                match={m}
                playerById={playerById}
                onSubmit={recordResult}
                readOnly={!editable}
                title={title}
              />
            )
          }
          const scores = entry.scoresOf(m)
          return (
            <MatchPadCard
              key={m.id}
              match={m}
              playerById={playerById}
              title={title}
              gamesA={scores.A}
              gamesB={scores.B}
              activeSide={active?.matchId === m.id ? active.side : null}
              onSelect={entry.select}
            />
          )
        })}
      </div>
    </div>
  )

  const table = <StandingsTable standings={standings} matches={pozo.matches} decided={decided} />

  return (
    <PageContainer className="space-y-4" {...guard}>
      <PozoHeader
        pozo={pozo}
        subtitle={`${pozoSizeLabel(pozo)} · ${pozo.config.courts} ${pozo.config.courts === 1 ? "cancha" : "canchas"}`}
        onChangeGroup={onChangeGroup}
        onFinish={onFinish}
        onFillRandomly={
          editable && isAdmin && viewingCurrent && pending > 0 ? fillRandomly : undefined
        }
      />

      {warmup ? (
        <PozoTimer
          key="warmup"
          variant="warmup"
          label="Calentamiento"
          endsAt={pozo.warmupEndsAt!}
          durationMs={pozo.config.warmupMin * 60_000}
          alarm
          keepAwake={editable}
        />
      ) : (
        <PozoTimer
          key="play"
          label={
            roundEndsAt === null
              ? "Pozo en juego"
              : pozo.currentRound === finalIndex
                ? "Ronda final"
                : `Ronda ${pozo.currentRound + 1} de ${pozo.totalRounds}`
          }
          endsAt={roundEndsAt ?? endsAt}
          durationMs={
            roundEndsAt === null
              ? pozo.config.totalDurationMin * 60_000
              : computeMatchDurationMin(pozo.config, pozo.totalRounds) * 60_000
          }
          secondary={roundEndsAt === null ? undefined : { label: "Todo el pozo", endsAt }}
          alarm
          keepAwake={editable}
        />
      )}

      {warmup ? (
        rounds
      ) : wide ? (
        <div className="grid grid-cols-[minmax(0,1fr)_24rem] items-start gap-6">
          {rounds}
          {table}
        </div>
      ) : (
        <Tabs value={tab} onValueChange={(next: Tab) => showTab(next)} className="gap-3">
          <TabsList>
            <TabsTrigger value="matches">Partidos</TabsTrigger>
            <TabsTrigger value="standings">Posiciones</TabsTrigger>
          </TabsList>
          <div {...(padOpen ? undefined : swipe)}>
            <TabsContent value="matches">{rounds}</TabsContent>
            <TabsContent value="standings">{table}</TabsContent>
          </div>
        </Tabs>
      )}

      {active && entry.match && (
        <ScorePad
          cell={`${active.matchId}-${active.side}`}
          team={(active.side === "A"
            ? [entry.match.teamA.playerA, entry.match.teamA.playerB]
            : [entry.match.teamB.playerA, entry.match.teamB.playerB]
          )
            .map((id) => playerById.get(id)?.name ?? "—")
            .join(" y ")}
          value={entry.scoresOf(entry.match)[active.side]}
          correcting={active.correcting}
          waits={padWaits}
          onEnter={entry.enter}
          onClose={closePad}
        />
      )}

      {canEdit && !(padOpen && (isMobile || wide)) && (
        <Actions docked={wide}>
          {warmup ? (
            <StepButton ref={actionRef} step="play" settleMs={WARMUP_MS} onClick={begin}>
              <PlayArrowIcon filled />
              Empezar a jugar
            </StepButton>
          ) : !viewingCurrent ? (
            <>
              <Status>Estás viendo la {roundLabel.toLowerCase()}</Status>
              <StepButton
                ref={actionRef}
                variant="secondary"
                onClick={comeBack}
              >
                Volver a la ronda en juego
              </StepButton>
            </>
          ) : pending > 0 ? (
            <>
              <Status>
                {pending === 1 ? "Falta 1 resultado" : `Faltan ${pending} resultados`} para avanzar
              </Status>
              <StepButton ref={actionRef} onClick={startEntry}>
                Cargar resultados
              </StepButton>
            </>
          ) : (
            <>
              <Status>Ronda completa</Status>
              <StepButton
                ref={actionRef}
                // A number meant for the pad makes it wait again.
                step={`round ${pozo.currentRound} ${scoresRest.count}`}
                settleMs={cameBack ? CAME_BACK_MS : scoresRest.count > 0 ? BLIND_TAP_MS : undefined}
                onClick={nextRound}
              >
                {isLastRound ? (
                  <>
                    <SportsScoreIcon />
                    Finalizar pozo
                  </>
                ) : pozo.currentRound + 1 === finalIndex ? (
                  <>
                    <TrophyIcon />
                    Ir a la final
                  </>
                ) : (
                  <>
                    Siguiente ronda
                    <ArrowForwardIcon />
                  </>
                )}
              </StepButton>
            </>
          )}
        </Actions>
      )}
    </PageContainer>
  )
}

/** With the table next to the matches the page is longer than the window, and
 *  the button at its end would be out of sight: it goes under the content, as
 *  on phones. */
function Actions({ docked, children }: { docked: boolean; children: React.ReactNode }) {
  const shell = useShell()
  if (!docked || !shell) return <ActionBar>{children}</ActionBar>
  return (
    shell.actions &&
    createPortal(
      <div className="bg-surface-container py-3">
        <ActionBar className="mx-auto w-full max-w-5xl px-6">{children}</ActionBar>
      </div>,
      shell.actions,
    )
  )
}

function Status({ children }: { children: React.ReactNode }) {
  return (
    <p
      aria-live="polite"
      className="text-center text-sm text-muted-foreground sm:mr-auto sm:text-left"
    >
      {children}
    </p>
  )
}
