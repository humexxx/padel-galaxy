import { scrollBehavior } from "@/lib/motion"

const scroller = () => document.getElementById("contenido")

export function scrollToTop() {
  scroller()?.scrollTo({ top: 0, behavior: scrollBehavior() })
}

/** For a button about to leave the page with the keyboard's focus on it. */
export function focusContent() {
  scroller()?.focus({ preventScroll: true })
}

const GAP = 8

function topIn(content: HTMLElement, el: Element) {
  return el.getBoundingClientRect().top - content.getBoundingClientRect().top + content.scrollTop
}

/**
 * Keeps the match being scored in view above the score pad. The page stops
 * where something begins, so nothing is left cut in half at its top: at the
 * page's own beginning if the match can be seen from there, or else at the
 * rounds or at one of the matches. If a whole match doesn't fit, the team's
 * line, and if not even that does, its score.
 */
export function showMatch(rounds: HTMLElement, matchId: string, side: string) {
  const content = scroller()
  const card = rounds.querySelector<HTMLElement>(`[data-match="${CSS.escape(matchId)}"]`)
  if (!content || !card) return
  const height = content.clientHeight
  const cardEnd = topIn(content, card) + card.offsetHeight
  const starts = [rounds, ...rounds.querySelectorAll("[data-match]")]

  let top = [0, ...starts.map((el) => topIn(content, el) - GAP)].find(
    (stop) => cardEnd <= stop + height,
  )
  if (top === undefined || cardEnd - top < card.offsetHeight) {
    const score = card.querySelector(`[data-side="${side}"]`)
    if (!score) return
    const line = score.parentElement
    const fits = line !== null && line.offsetHeight + GAP <= height
    top = topIn(content, fits ? line : score) - GAP
  }
  // The last matches can't be taken to the top without some room under them.
  const needed = top + height - topIn(content, rounds)
  if (needed > rounds.offsetHeight) rounds.style.minHeight = `${needed}px`
  content.scrollTo({ top, behavior: scrollBehavior() })
}

/** Takes back the room under the matches. The browser leaves the page where
 *  it ends now, maybe halfway through the tabs. */
export function closeMatch(rounds: HTMLElement) {
  rounds.style.minHeight = ""
  const content = scroller()
  const tabs = rounds.closest("[data-slot=tabs]")?.querySelector<HTMLElement>("[role=tablist]")
  if (!content || !tabs) return
  const top = topIn(content, tabs)
  if (content.scrollTop > top && content.scrollTop < top + tabs.offsetHeight) {
    content.scrollTo({ top, behavior: scrollBehavior() })
  }
}

/** Keeps the page's last element reaching the bottom of the screen, whatever
 *  banner comes and goes above it. A ref callback. */
export function fillContent(el: HTMLElement | null) {
  const content = scroller()
  if (!el || !content) return
  const observer = new ResizeObserver(() => {
    el.style.minHeight = `${Math.floor(content.clientHeight - topIn(content, el))}px`
  })
  observer.observe(content)
  if (content.firstElementChild) observer.observe(content.firstElementChild)
  return () => {
    observer.disconnect()
    el.style.minHeight = ""
  }
}
