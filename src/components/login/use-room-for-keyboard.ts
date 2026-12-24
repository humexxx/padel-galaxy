import * as React from "react"

import { isTypingTarget } from "@/lib/keyboard"
import { scrollBehavior } from "@/lib/motion"

/** Shorter than any phone keyboard, taller than the browser's own bars. */
const MIN_KEYBOARD_PX = 120
const MARGIN_PX = 16
/** After the keyboard and the browser's own scroll to the field are done. */
const SETTLED_MS = 120

/**
 * Phones draw the keyboard over the page and only scroll far enough to show
 * the field, so the button under it stays out of sight. This publishes the
 * covered height on `page` as `--keyboard`, for it to leave that much room,
 * and then scrolls until `button` shows, as long as the field still does.
 */
export function useRoomForKeyboard(
  page: React.RefObject<HTMLElement | null>,
  button: React.RefObject<HTMLElement | null>,
) {
  React.useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    let timer: number | undefined
    let shown: Element | null = null

    function update() {
      const field = document.activeElement
      // Pinch-zoom shrinks the visual viewport too; the scale undoes that.
      const visible = viewport!.height * viewport!.scale
      const covered = Math.round(document.documentElement.clientHeight - visible)
      const open = isTypingTarget(field) && covered >= MIN_KEYBOARD_PX
      page.current?.style.setProperty("--keyboard", open ? `${covered}px` : "0px")
      window.clearTimeout(timer)
      if (!open) shown = null
      // Once per field: from there on the user can scroll away.
      else if (field !== shown) timer = window.setTimeout(() => reveal(field!), SETTLED_MS)
    }

    function reveal(field: Element) {
      if (!button.current) return
      shown = field
      const top = viewport!.offsetTop
      const bottom = top + viewport!.height
      const below = button.current.getBoundingClientRect().bottom + MARGIN_PX - bottom
      const spare = field.getBoundingClientRect().top - MARGIN_PX - top
      const distance = Math.min(below, spare)
      if (distance > 0) window.scrollBy({ top: distance, behavior: scrollBehavior() })
    }

    // Moving between fields blurs one before focusing the next.
    function updateSoon() {
      window.setTimeout(update, 0)
    }

    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    document.addEventListener("focusin", updateSoon)
    document.addEventListener("focusout", updateSoon)
    return () => {
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
      document.removeEventListener("focusin", updateSoon)
      document.removeEventListener("focusout", updateSoon)
      window.clearTimeout(timer)
    }
  }, [page, button])
}
