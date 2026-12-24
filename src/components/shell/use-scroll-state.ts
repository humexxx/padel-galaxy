import * as React from "react"

/** Ignore the jitter of a resting thumb and iOS's rubber band. */
const DIRECTION_THRESHOLD_PX = 12

/**
 * Publishes the scroller's state on the shell, for CSS to react to:
 *
 *   data-scrolled           content is passing under the app bar, which
 *                           takes the tone of the bars at the bottom
 *   data-scrolling="down"   the extended FAB shrinks to its icon, out of the
 *                           way of what is being read
 */
function publishScroll(
  shell: HTMLElement,
  scroller: HTMLElement,
  onScrolled: (scrolled: boolean) => void,
): () => void {
  let anchor = scroller.scrollTop

  function onScroll() {
    const top = Math.max(0, scroller.scrollTop)
    shell.toggleAttribute("data-scrolled", top > 4)
    onScrolled(top > 4)
    if (top <= 4) {
      delete shell.dataset.scrolling
      anchor = top
    } else if (Math.abs(top - anchor) > DIRECTION_THRESHOLD_PX) {
      if (top > anchor) shell.dataset.scrolling = "down"
      else delete shell.dataset.scrolling
      anchor = top
    }
  }
  onScroll()
  scroller.addEventListener("scroll", onScroll, { passive: true })
  return () => scroller.removeEventListener("scroll", onScroll)
}

/** Returns whether content is passing under the app bar. */
export function useScrollState(
  shell: React.RefObject<HTMLElement | null>,
  scroller: React.RefObject<HTMLElement | null>,
): boolean {
  const [scrolled, setScrolled] = React.useState(false)
  React.useEffect(() => {
    if (shell.current && scroller.current) {
      return publishScroll(shell.current, scroller.current, setScrolled)
    }
  }, [shell, scroller])
  return scrolled
}
