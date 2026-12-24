import * as React from "react"

import { scrollBehavior } from "@/lib/motion"

/** A scroll that has been still this long is over. */
const SETTLE_MS = 150
/** How long a day that isn't in the list yet has to show up in it. */
const WAIT_MS = 2000
/** Slack for fractional positions, and for the thumb that rests on the screen. */
const SLACK_PX = 8

/**
 * Ties the agenda's scroll to a day: which one is being read, and how to get
 * to another. Works for any list whose days carry `data-day`, with a focusable
 * `h3` for whoever goes to one with the keyboard, inside the
 * closest `data-agenda-scroller` or the page's own scroller.
 *
 * `listKey` says what is listed (the tab, the filters). When it changes, the
 * list is read from its start again.
 */
export function useAgendaScroll(days: string[], listKey: string) {
  // State and not a ref: the list moves to another scroller when the window
  // gets room for the panes, and everything here has to follow it.
  const [list, setList] = React.useState<HTMLDivElement | null>(null)
  const [read, setRead] = React.useState<string | null>(null)
  const shownKey = React.useRef(listKey)

  // The day asked for wins over the one the scroll position suggests: the
  // last days of the list never get to the top of the screen. `top` is where
  // that scroll ended, null while it is still on its way.
  const asked = React.useRef<{ top: number | null } | null>(null)
  const waitingFor = React.useRef<{ day: string; focus: boolean; until: number } | null>(null)
  const settleTimer = React.useRef(0)

  const settleSoon = React.useCallback(() => {
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      const scroller = scrollerOf(list)
      if (asked.current && scroller) asked.current.top = scroller.scrollTop
    }, SETTLE_MS)
  }, [list])

  const goTo = React.useCallback(
    (day: string, focus = false, behavior: ScrollBehavior = scrollBehavior()) => {
      const scroller = scrollerOf(list)
      const target = list?.querySelector<HTMLElement>(`[data-day="${day}"]`)
      if (!list || !scroller || !target) {
        waitingFor.current = { day, focus, until: Date.now() + WAIT_MS }
        return
      }
      waitingFor.current = null
      setRead(day)
      asked.current = { top: null }
      settleSoon()
      if (focus) target.querySelector("h3")?.focus({ preventScroll: true })
      const distance =
        target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - insetOf(target)
      // The first day already shows under whatever comes before the list.
      if (distance > 0 && !target.previousElementSibling) return
      scroller.scrollBy({ top: distance, behavior })
    },
    [list, settleSoon],
  )

  React.useEffect(() => {
    const scroller = scrollerOf(list)
    if (!list || !scroller) return
    let frame = 0

    const waited = waitingFor.current
    if (waited && days.includes(waited.day) && Date.now() < waited.until) {
      goTo(waited.day, waited.focus, "instant")
    } else if (shownKey.current !== listKey) {
      asked.current = null
      const past = scroller.getBoundingClientRect().top - list.getBoundingClientRect().top
      if (past > 0) scroller.scrollBy({ top: -past - insetOf(list), behavior: "instant" })
    }
    shownKey.current = listKey

    function update() {
      frame = 0
      if (asked.current) {
        const { top } = asked.current
        if (top === null || Math.abs(scroller!.scrollTop - top) <= SLACK_PX) return
        asked.current = null
      }
      setRead(dayAt(list!, scroller!))
    }
    function onScroll() {
      if (asked.current?.top === null) settleSoon()
      else frame ||= window.requestAnimationFrame(update)
    }
    function takeOver() {
      if (asked.current?.top === null) asked.current = null
    }

    update()
    scroller.addEventListener("scroll", onScroll, { passive: true })
    scroller.addEventListener("wheel", takeOver, { passive: true })
    scroller.addEventListener("touchmove", takeOver, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      scroller.removeEventListener("scroll", onScroll)
      scroller.removeEventListener("wheel", takeOver)
      scroller.removeEventListener("touchmove", takeOver)
    }
  }, [list, days, listKey, goTo, settleSoon])

  React.useEffect(() => () => window.clearTimeout(settleTimer.current), [])

  const day = read !== null && days.includes(read) ? read : (days[0] ?? null)
  return { listRef: setList, day, goTo }
}

function scrollerOf(list: HTMLElement | null): HTMLElement | null {
  return list?.closest<HTMLElement>("[data-agenda-scroller], main") ?? null
}

/** What covers the top of the scroller, as `scroll-margin-top` has it. */
function insetOf(element: HTMLElement): number {
  return parseFloat(getComputedStyle(element).scrollMarginTop) || 0
}

function dayAt(list: HTMLElement, scroller: HTMLElement): string | null {
  const days = list.querySelectorAll<HTMLElement>("[data-day]")
  if (days.length === 0) return null
  const inset = insetOf(days[0])
  const max = scroller.scrollHeight - scroller.clientHeight
  const span = Math.min(max, scroller.clientHeight)
  // Over the last screenful the line that decides slides down to the bottom,
  // so that every day gets its turn before the scroll runs out.
  const slide = span > 0 ? Math.max(0, (scroller.scrollTop - max + span) / span) : 0
  const line =
    scroller.getBoundingClientRect().top +
    inset +
    SLACK_PX +
    slide * (scroller.clientHeight - inset - SLACK_PX)

  let current = days[0].dataset.day ?? null
  for (const day of days) {
    if (day.getBoundingClientRect().top > line) break
    current = day.dataset.day ?? null
  }
  return current
}
