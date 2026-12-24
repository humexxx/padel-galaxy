import * as React from "react"

import { CheckIcon, ProgressActivityIcon } from "@/components/icons"
import { isScored, type Side } from "@/components/pozo/use-score-entry"
import { Monogram } from "@/components/ui/monogram"
import { cn } from "@/lib/utils"
import type { Match, Player } from "@/lib/pozo/types"

type Props = {
  match: Match
  playerById: Map<string, Player>
  onSubmit: (matchId: string, gamesA: number, gamesB: number) => void
  readOnly?: boolean
  /** Replaces "Cancha N", e.g. "Final" in a final round. */
  title?: string
}

type SaveState = "idle" | "saving" | "saved"

const SAVE_DEBOUNCE_MS = 400
const SAVED_FADE_MS = 1400

function parseScore(value: string): number | null {
  const n = Number.parseInt(value, 10)
  if (!Number.isFinite(n) || n < 0) return null
  return n
}

export const MatchCard = React.memo(MatchCardImpl)

/**
 * Implementation behind the memoized export. React.memo bails out on
 * re-renders when none of (match, playerById, onSubmit, readOnly) changed by
 * reference. Combined with the always-fresh `pozoRef` in `usePozo`, the
 * parent's `onSubmit` (= recordResult) and `playerById` stay stable across
 * the 1 Hz timer tick — so cards only re-render when their own match
 * actually changes (Firestore push, local edit) or the readOnly flag flips.
 */
function MatchCardImpl({ match, playerById, onSubmit, readOnly, title }: Props) {
  const [gamesA, setGamesA] = React.useState(match.gamesA?.toString() ?? "")
  const [gamesB, setGamesB] = React.useState(match.gamesB?.toString() ?? "")
  const [saveState, setSaveState] = React.useState<SaveState>("idle")
  const fadeRef = React.useRef<number | null>(null)
  const isFirstSyncRef = React.useRef(true)
  // True while one of this card's inputs has focus. Results arriving from
  // outside then wait until the user leaves the card, instead of replacing
  // what they are in the middle of typing.
  const [editing, setEditing] = React.useState(false)

  // Sync local state when the match updates from outside (Firestore
  // subscription, admin auto-fill, another device, etc.). Skip the very
  // first run (initial mount) so we don't flash "Guardado" for data that
  // was already there before the user opened the round.
  //
  // `syncedRef` is the result last copied into (or saved from) the inputs.
  // Coming back from editing only re-syncs if the match changed meanwhile,
  // so a half-typed score (one side filled) isn't wiped just because the
  // user tapped elsewhere.
  const syncedRef = React.useRef({ a: match.gamesA, b: match.gamesB })
  React.useEffect(() => {
    const synced = syncedRef.current
    // Hold results from outside only while there's typing of our own that
    // isn't saved yet; a focused card that's up to date still updates.
    const dirty = parseScore(gamesA) !== synced.a || parseScore(gamesB) !== synced.b
    if (editing && dirty) return
    if (!isFirstSyncRef.current && synced.a === match.gamesA && synced.b === match.gamesB) {
      return
    }
    syncedRef.current = { a: match.gamesA, b: match.gamesB }
    setGamesA(match.gamesA?.toString() ?? "")
    setGamesB(match.gamesB?.toString() ?? "")
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false
      return
    }
    // External writes that produce a complete score flash the badge as
    // "Guardado" too — same UX as a local edit completing.
    if (match.gamesA !== null && match.gamesB !== null) {
      setSaveState("saved")
      if (fadeRef.current) window.clearTimeout(fadeRef.current)
      fadeRef.current = window.setTimeout(() => setSaveState("idle"), SAVED_FADE_MS)
    }
  }, [match.gamesA, match.gamesB, editing, gamesA, gamesB])

  // Debounced auto-save: every keystroke schedules a save 400ms later and
  // resets if the user keeps typing. The cleanup flushes any pending save on
  // unmount (so navigating to the next round persists in-flight edits).
  const debounceRef = React.useRef<number | null>(null)

  // saveRef.current always holds the latest "best known" save fn so the
  // unmount cleanup uses up-to-date local state without stale closures.
  // Assigned in an effect (not during render) per the rules of refs; the
  // only readers run after paint (debounce timer, unmount cleanup), so the
  // one-frame lag is unobservable.
  const saveRef = React.useRef<() => void>(() => undefined)
  React.useEffect(() => {
    saveRef.current = () => {
      const a = parseScore(gamesA)
      const b = parseScore(gamesB)
      if (a === null || b === null) return
      // Already stored — possibly someone else entered the same result
      // while this was being typed. Nothing to write, but it is saved.
      if (a !== match.gamesA || b !== match.gamesB) onSubmit(match.id, a, b)
      syncedRef.current = { a, b }
      setSaveState("saved")
      if (fadeRef.current) window.clearTimeout(fadeRef.current)
      fadeRef.current = window.setTimeout(() => setSaveState("idle"), SAVED_FADE_MS)
    }
  })

  function scheduleSave(nextA: string, nextB: string) {
    setGamesA(nextA)
    setGamesB(nextB)
    const a = parseScore(nextA)
    const b = parseScore(nextB)
    // Only enter "saving" once both scores are complete numbers — avoids
    // flashing the indicator while the user types the first digit.
    if (a === null || b === null) {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
      debounceRef.current = null
      setSaveState("idle")
      return
    }
    if (a === match.gamesA && b === match.gamesB) return
    setSaveState("saving")
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null
      saveRef.current()
    }, SAVE_DEBOUNCE_MS)
  }

  function flushPendingSave() {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = null
      saveRef.current()
    }
  }

  // Leaving the card saves what was typed right away, so the external sync
  // that resumes on blur finds the same value and leaves it alone.
  function handleBlur(e: React.FocusEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    flushPendingSave()
    // Emptying a box doesn't delete the result: show what is still counted.
    if (isScored(match) && (parseScore(gamesA) === null || parseScore(gamesB) === null)) {
      syncedRef.current = { a: match.gamesA, b: match.gamesB }
      setGamesA(String(match.gamesA))
      setGamesB(String(match.gamesB))
    }
    setEditing(false)
  }

  // A phone locked or switched to another app mid-typing may never blur
  // the input; save what's there. Once saved the card is no longer
  // holding anything back, and the input keeps its focus for when the
  // user returns.
  React.useEffect(() => {
    if (!editing) return
    function onHide() {
      if (document.visibilityState !== "hidden") return
      flushPendingSave()
    }
    document.addEventListener("visibilitychange", onHide)
    return () => document.removeEventListener("visibilitychange", onHide)
  })

  // Flush on unmount: if the user clicked "Siguiente ronda" mid-typing, the
  // last edit still gets persisted before the card disappears.
  React.useEffect(() => {
    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current)
        debounceRef.current = null
        saveRef.current()
      }
      if (fadeRef.current) {
        window.clearTimeout(fadeRef.current)
      }
    }
  }, [])

  return (
    <MatchFrame
      match={match}
      title={title}
      playerById={playerById}
      badge={<SaveBadge state={saveState} />}
      onFocus={readOnly ? undefined : () => setEditing(true)}
      onBlur={readOnly ? undefined : handleBlur}
      score={(side, team) => {
        const won = winnerOf(match) === side
        if (readOnly) {
          return <ScoreDisplay value={side === "A" ? match.gamesA : match.gamesB} won={won} />
        }
        return (
          <ScoreInput
            value={side === "A" ? gamesA : gamesB}
            won={won}
            onChange={(v) => (side === "A" ? scheduleSave(v, gamesB) : scheduleSave(gamesA, v))}
            aria-label={`Games de ${team}`}
          />
        )
      }}
    />
  )
}

type PadCardProps = {
  match: Match
  playerById: Map<string, Player>
  title?: string
  /** What to show for each team, which may be half of a result not saved yet. */
  gamesA: number | null
  gamesB: number | null
  /** The team the score pad is typing into, when it is this match's turn. */
  activeSide: Side | null
  onSelect: (matchId: string, side: Side) => void
}

/** The same card for touch screens: the scores are buttons that bring up the
 *  score pad, which owns the numbers. */
export const MatchPadCard = React.memo(function MatchPadCard({
  match,
  playerById,
  title,
  gamesA,
  gamesB,
  activeSide,
  onSelect,
}: PadCardProps) {
  const saved = useSavedFlash(match)
  return (
    <MatchFrame
      match={match}
      title={title}
      playerById={playerById}
      active={activeSide !== null}
      badge={<SaveBadge state={saved ? "saved" : "idle"} />}
      score={(side, team) => (
        <ScoreButton
          data-side={side}
          team={team}
          value={side === "A" ? gamesA : gamesB}
          active={activeSide === side}
          won={winnerOf(match) === side}
          onClick={() => onSelect(match.id, side)}
        />
      )}
    />
  )
})

/** True for a moment after a result lands, from this phone or another. */
function useSavedFlash(match: Match): boolean {
  const result =
    match.gamesA === null || match.gamesB === null ? null : `${match.gamesA}-${match.gamesB}`
  const seen = React.useRef(result)
  const [flash, setFlash] = React.useState(false)
  React.useEffect(() => {
    if (seen.current === result) return
    seen.current = result
    if (result === null) return
    setFlash(true)
    const id = window.setTimeout(() => setFlash(false), SAVED_FADE_MS)
    return () => window.clearTimeout(id)
  }, [result])
  return flash
}

function winnerOf(match: Match): Side | null {
  if (match.gamesA === null || match.gamesB === null || match.gamesA === match.gamesB) return null
  return match.gamesA > match.gamesB ? "A" : "B"
}

/** One court: two teams, each with its score at the end of the line. */
function MatchFrame({
  match,
  title,
  playerById,
  badge,
  score,
  active,
  ...props
}: {
  match: Match
  title?: string
  playerById: Map<string, Player>
  badge: React.ReactNode
  score: (side: Side, team: string) => React.ReactNode
  active?: boolean
} & Pick<React.ComponentProps<"article">, "onFocus" | "onBlur">) {
  const id = React.useId()
  const winner = winnerOf(match)
  return (
    <article
      data-match={match.id}
      aria-labelledby={id}
      className={cn(
        "@container rounded-[20px] bg-card px-4 pt-3 pb-3 text-card-foreground transition-shadow duration-200",
        active && "shadow-elevation-2",
      )}
      {...props}
    >
      <header className="flex h-6 items-center justify-between gap-2">
        <h3 id={id} className="truncate text-sm font-medium text-muted-foreground">
          {title ?? `Cancha ${match.court}`}
        </h3>
        {badge}
      </header>
      {(["A", "B"] as const).map((side) => {
        const pair = side === "A" ? match.teamA : match.teamB
        const names = [pair.playerA, pair.playerB].map((p) => playerById.get(p)?.name ?? "—")
        return (
          <div key={side} className="flex items-center gap-3 py-1.5 @max-[9rem]:flex-wrap">
            <span className="flex shrink-0 -space-x-2 @max-[15rem]:hidden">
              {names.map((name, i) => (
                <Monogram key={i} name={name} className="size-8 text-sm ring-2 ring-card" />
              ))}
            </span>
            <ul
              className={cn(
                "min-w-0 flex-1 text-[0.9375rem] leading-5 @max-[9rem]:basis-full",
                winner === side && "font-semibold",
                winner !== null && winner !== side && "text-muted-foreground",
              )}
            >
              {names.map((name, i) => (
                <li key={i} className="truncate">
                  {name}
                </li>
              ))}
            </ul>
            {score(side, names.join(" y "))}
          </div>
        )
      })}
    </article>
  )
}

/**
 * Save indicator with a STABLE footprint — fixed height + min-width sized
 * to the widest possible label ("Guardando…"). When idle, an invisible
 * placeholder of the same shape holds the slot open so the card header
 * never reflows by even a pixel as the badge fades in/out.
 *
 * `key={state}` re-runs the fade-in animation on each transition.
 */
function SaveBadge({ state }: { state: SaveState }) {
  return (
    <span
      // grid + place-items-end lets the active label and the invisible
      // placeholder stack on the SAME cell, so width is locked to whichever
      // is widest (typically "Guardando…").
      className="grid h-5 place-items-end text-xs font-medium leading-none"
      aria-live="polite"
    >
      {/* Invisible width-reservation row: never changes, never animates. */}
      <span
        aria-hidden
        className="invisible col-start-1 row-start-1 inline-flex items-center gap-1 @max-[12rem]:hidden"
      >
        <ProgressActivityIcon className="size-3.5" />
        Guardando…
      </span>
      {/* Active label, overlaid on the same grid cell. */}
      {state !== "idle" && (
        <span
          key={state}
          className={cn(
            "col-start-1 row-start-1 inline-flex items-center gap-1",
            "animate-in fade-in-0 slide-in-from-bottom-1 duration-200",
            state === "saving" && "text-muted-foreground",
            state === "saved" && "text-success",
          )}
        >
          {state === "saving" ? (
            <>
              <ProgressActivityIcon className="size-3.5 animate-spin" />
              <span className="@max-[12rem]:sr-only">Guardando…</span>
            </>
          ) : (
            <>
              <CheckIcon className="size-3.5" />
              <span className="@max-[12rem]:sr-only">Guardado</span>
            </>
          )}
        </span>
      )}
    </span>
  )
}

const scoreBox =
  "ml-auto flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl tabular-nums"
const wonBox = "bg-secondary font-medium text-secondary-foreground"

function ScoreButton({
  team,
  value,
  active,
  won,
  ...props
}: {
  team: string
  value: number | null
  active: boolean
  won: boolean
} & Omit<React.ComponentProps<"button">, "value">) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={active}
      aria-label={`Games de ${team}: ${value ?? "sin cargar"}`}
      className={cn(
        scoreBox,
        "state-layer transition-[background-color,box-shadow,opacity] outline-none select-none in-data-resting:opacity-40 focus-visible:ring-2 focus-visible:ring-ring",
        won ? wonBox : "bg-muted",
        value === null && !active && "ring-1 ring-input ring-inset",
        active && "bg-card text-foreground ring-2 ring-primary ring-inset",
      )}
    >
      {value ??
        (active ? (
          <span aria-hidden className="h-7 w-0.5 animate-caret-blink rounded-full bg-primary" />
        ) : (
          <span aria-hidden className="h-0.5 w-3 rounded-full bg-muted-foreground" />
        ))}
    </button>
  )
}

function ScoreInput({
  value,
  won,
  onChange,
  ...rest
}: {
  value: string
  won: boolean
  onChange: (v: string) => void
} & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const ref = React.useRef<HTMLInputElement>(null)
  // A result that lands from another phone under the cursor: the next digit
  // replaces it, instead of making a 43 out of a 4 and a 3.
  const typed = React.useRef(value)
  React.useLayoutEffect(() => {
    if (value === typed.current) return
    typed.current = value
    if (document.activeElement === ref.current) ref.current?.select()
  }, [value])

  return (
    <input
      ref={ref}
      // Not "number": the wheel and the arrow keys would change a score
      // that is already saved.
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder=" "
      value={value}
      onFocus={(e) => e.target.select()}
      onClick={(e) => e.currentTarget.select()}
      onChange={(e) => {
        typed.current = e.target.value.replace(/\D/g, "").slice(0, 2)
        onChange(typed.current)
      }}
      className={cn(
        scoreBox,
        "state-layer text-center transition-[background-color,box-shadow] outline-none focus:bg-card focus:text-foreground focus:ring-2 focus:ring-primary focus:ring-inset",
        won ? wonBox : "bg-muted",
        value === "" && "ring-1 ring-input ring-inset",
      )}
      {...rest}
    />
  )
}

function ScoreDisplay({ value, won }: { value: number | null; won: boolean }) {
  return <span className={cn(scoreBox, won && wonBox)}>{value ?? "–"}</span>
}
