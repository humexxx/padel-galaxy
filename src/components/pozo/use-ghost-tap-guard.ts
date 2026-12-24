import * as React from "react"

/** How long the number keys take to be ready when the pad comes up. */
export const PAD_READY_MS = 350
/** The same over a result that is already saved: a single key replaces it, so
 *  even a slow second tap has to be left out. */
export const SAVED_READY_MS = 1100
/** Longer than the gaps in a run of taps. */
const GHOST_TAP_MS = 800
/** However much one insists, everything else works after this. */
const GHOST_LIMIT_MS = 2000
/** For a tap that began on another page: there every tap waits. */
const ARRIVAL_MS = 600
/** Numbers still being typed when the pad has already closed, at any pace one
 *  types without looking up. */
export const BLIND_TAP_MS = 1100
/** When the pad closed because there was nothing left to type. */
const DONE_TAP_MS = 300
/** However much one insists, the keys over a saved result work after this. */
const SAVED_LIMIT_MS = 3200
/** How far apart the taps of a nervous thumb may land. */
const SAME_PLACE_PX = 48
/** Around the keys, as much as there is between them. */
const GAP_PX = 8

type Tap = {
  x: number
  y: number
  target: EventTarget
  at: number
  /** For a number key: the score it went to. */
  cell?: string
}

type Options = {
  /** How long every tap waits after mounting. */
  arrivalMs?: number
  /** The score the pad is typing into. Left out while there's no pad. */
  cell?: string
  /** That score is part of a saved result. */
  correcting?: boolean
  /** Matches the user still expects to type when the pad closes: another
   *  phone got there first. */
  owed?: React.RefObject<Set<string>>
  /** The pad has to show that its keys wait again. */
  onKeyDropped?: (waitMs: number) => void
  /** A number meant for the pad fell where it no longer is. */
  onBlindTap?: () => void
}

function anyLeft(owed: Options["owed"]): boolean {
  return owed !== undefined && owed.current.size > 0
}

function samePlace(tap: Tap, e: React.MouseEvent): boolean {
  // Clicks from the keyboard have no position.
  if (e.detail === 0) return tap.target === e.target
  return Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < SAME_PLACE_PX
}

/**
 * A tap that changes `screen` leaves something else under the same thumb.
 * This drops the rest of a double or triple tap: the clicks in the same place
 * as the one that caused the change, until there is a pause.
 *
 * - A number key only waits as long as the pad shows its keys as not ready.
 *   After that every tap is a score, or the ones that follow would land on
 *   the wrong team.
 * - Over a saved result a double tap on a key counts once: the second one
 *   would replace the other team's score.
 * - If another phone closes the pad halfway through, a number typed without
 *   looking up would replace some other result or close the round: no tap
 *   counts where the keys were until there is a pause. `onPadDismissed` tells
 *   when the user closed it.
 * - The buttons that move the pozo forward have their own pause (StepButton).
 *
 * Right after mounting, the tap before was on another page and its place is
 * unknown: none goes through.
 *
 * Spread `guard` on the page's element. React events cross portals, so it
 * covers the bars at the bottom too.
 */
export function useGhostTapGuard(
  screen: string,
  {
    arrivalMs = ARRIVAL_MS,
    cell,
    correcting = false,
    owed,
    onKeyDropped,
    onBlindTap,
  }: Options = {},
) {
  const padOpen = cell !== undefined
  const last = React.useRef<Tap | null>(null)
  const cause = React.useRef<Tap | "unknown" | null>("unknown")
  const mounted = React.useRef(false)
  const changedAt = React.useRef(0)
  const droppedAt = React.useRef(0)
  const keys = React.useRef<DOMRect | null>(null)
  const dismissed = React.useRef(false)
  const blindUntil = React.useRef(0)

  React.useLayoutEffect(() => {
    const now = Date.now()
    changedAt.current = now
    droppedAt.current = 0
    if (mounted.current) {
      // Otherwise it was another phone, and no tap here has an echo to drop.
      const ours = last.current !== null && now - last.current.at < 1000
      cause.current = ours ? last.current : null
    }
    mounted.current = true
  }, [screen])

  React.useLayoutEffect(() => {
    if (!padOpen) return
    dismissed.current = false
    keys.current = document.querySelector("[data-score-keys]")?.getBoundingClientRect() ?? null
    return () => {
      blindUntil.current = dismissed.current
        ? 0
        : Date.now() + (anyLeft(owed) ? BLIND_TAP_MS : DONE_TAP_MS)
    }
  }, [padOpen, owed])

  function isBlind(e: Pick<MouseEvent, "detail" | "clientX" | "clientY">, now: number): boolean {
    const area = keys.current
    return (
      !padOpen &&
      e.detail !== 0 &&
      now < blindUntil.current &&
      area !== null &&
      e.clientX > area.left - GAP_PX &&
      e.clientX < area.right + GAP_PX &&
      e.clientY > area.top - GAP_PX &&
      e.clientY < area.bottom + GAP_PX
    )
  }

  // On the document, because the numbers that fall beside the page's content
  // count too: whoever types them is still going.
  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      const now = Date.now()
      if (!anyLeft(owed) || !isBlind(e, now)) return
      blindUntil.current = now + BLIND_TAP_MS
      onBlindTap?.()
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  })

  function isGhost(e: React.MouseEvent, now: number): boolean {
    const target = e.target as Element
    const quiet = now - Math.max(changedAt.current, droppedAt.current)
    if (target.closest("[data-step]")) return false
    const repeated =
      cause.current === "unknown" || (cause.current !== null && samePlace(cause.current, e))
    if (target.closest("[data-score-keys]")) {
      if (!correcting) return repeated && quiet < PAD_READY_MS
      return repeated && quiet < SAVED_READY_MS && now < changedAt.current + SAVED_LIMIT_MS
    }
    if (cause.current === "unknown") return quiet < arrivalMs
    return repeated && quiet < GHOST_TAP_MS && now < changedAt.current + GHOST_LIMIT_MS
  }

  /** The second half of a double tap on the key of the score before. */
  function isEcho(e: React.MouseEvent, now: number): boolean {
    const tap = last.current
    return (
      correcting &&
      e.detail !== 0 &&
      tap?.cell !== undefined &&
      tap.cell !== cell &&
      now - tap.at < PAD_READY_MS &&
      samePlace(tap, e)
    )
  }

  const guard = {
    onClickCapture(e: React.MouseEvent) {
      const now = Date.now()
      const target = e.target as Element
      const pad = target.closest("[data-score-keys]")
      const blind = isBlind(e, now)
      const echo = pad !== null && isEcho(e, now)
      const dropped = blind || echo || isGhost(e, now)
      if (pad) keys.current = pad.getBoundingClientRect()
      if (dropped) {
        e.preventDefault()
        e.stopPropagation()
        droppedAt.current = now
        if (pad) {
          const limit = changedAt.current + SAVED_LIMIT_MS - now
          onKeyDropped?.(correcting && !echo ? Math.min(SAVED_READY_MS, limit) : PAD_READY_MS)
        }
      } else if (pad) {
        // A number went in, so this is typing and not a nervous thumb.
        cause.current = null
      }
      last.current = {
        x: e.clientX,
        y: e.clientY,
        target,
        at: now,
        cell: echo ? last.current?.cell : pad ? cell : undefined,
      }
    },
    /** Enter held down keeps clicking whatever has the focus by then. */
    onKeyDownCapture(e: React.KeyboardEvent) {
      if (e.repeat && e.key === "Enter") e.preventDefault()
    },
  }

  function onPadDismissed() {
    dismissed.current = true
  }

  return { guard, onPadDismissed }
}
