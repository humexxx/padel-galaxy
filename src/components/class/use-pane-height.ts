import * as React from "react"

/** Any less and the panes would be slits. The page scrolls to the rest. */
const MIN_HEIGHT_PX = 280

/**
 * Gives an element the rest of the screen: from where it starts to the bottom
 * edge of the page's scroller, so that what is inside can scroll by itself.
 * It is measured because the app shows notices of its own above some pages.
 */
export function usePaneHeight(): [React.RefObject<HTMLDivElement | null>, React.CSSProperties] {
  const ref = React.useRef<HTMLDivElement>(null)
  const [style, setStyle] = React.useState<React.CSSProperties>({})

  React.useLayoutEffect(() => {
    const pane = ref.current
    const scroller = pane?.closest("main")
    const content = scroller?.firstElementChild
    if (!pane || !scroller || !content) return

    function measure() {
      const top =
        pane!.getBoundingClientRect().top -
        scroller!.getBoundingClientRect().top +
        scroller!.scrollTop
      // The panes reach the edge, over the room the page leaves at its end.
      const below = parseFloat(getComputedStyle(content!).paddingBottom) || 0
      setStyle({
        height: Math.max(MIN_HEIGHT_PX, Math.floor(scroller!.clientHeight - top)),
        marginBottom: -below,
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    for (const block of content.children) observer.observe(block)
    return () => observer.disconnect()
  }, [])

  return [ref, style]
}
