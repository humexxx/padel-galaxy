import * as React from "react"
import { useLocation } from "react-router"

import { isTypingTarget } from "@/lib/keyboard"

const OPEN_POPUP = "[role=dialog]:not([data-closed]), [role=menu]:not([data-closed])"

/**
 * What loading a document would do, for the shell's inner scroller: the keys
 * that scroll work as soon as a page opens, and a screen reader starts from
 * its content, not from a link in the navigation. Unless the page, or
 * something open over it, already has the focus somewhere better.
 */
export function usePageFocus(ref: React.RefObject<HTMLElement | null>) {
  const { pathname } = useLocation()
  React.useEffect(() => {
    const scroller = ref.current
    const focused = document.activeElement
    if (!scroller || scroller.contains(focused)) return
    if (isTypingTarget(focused) || focused?.closest(OPEN_POPUP)) return
    scroller.focus({ preventScroll: true })
  }, [ref, pathname])
}
