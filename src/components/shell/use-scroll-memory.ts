import * as React from "react"
import { useLocation, useNavigationType } from "react-router"

/** Lists fill in after their first snapshot, which on a club's network can
 *  take a while; keep trying to restore until then, or until the user moves. */
const RESTORE_WINDOW_MS = 5000

const positions = new Map<string, number>()

/**
 * What the browser does for a scrolling document, for the shell's inner
 * scroller: a new page starts at the top and going back returns to where
 * the user left off.
 */
export function useScrollMemory(ref: React.RefObject<HTMLElement | null>) {
  const { key, pathname } = useLocation()
  const navigationType = useNavigationType()
  const lastPathname = React.useRef<string | null>(null)

  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const samePage = lastPathname.current === pathname
    lastPathname.current = pathname

    const target = navigationType === "POP" ? (positions.get(key) ?? 0) : 0
    let observer: ResizeObserver | null = null
    let timer: number | null = null

    function stopRestoring() {
      observer?.disconnect()
      observer = null
      if (timer !== null) window.clearTimeout(timer)
      timer = null
    }

    // A change of query string (a tab, a filter) is still the same page: it
    // stays where it is, and that is where its new entry was left.
    if (samePage) {
      positions.set(key, el.scrollTop)
    } else {
      el.scrollTop = target
      if (target > 0 && el.scrollTop < target && el.firstElementChild) {
        observer = new ResizeObserver(() => {
          el.scrollTop = target
          if (el.scrollTop >= target) stopRestoring()
        })
        observer.observe(el.firstElementChild)
        timer = window.setTimeout(stopRestoring, RESTORE_WINDOW_MS)
      }
    }

    function remember() {
      if (!observer) positions.set(key, el!.scrollTop)
    }
    el.addEventListener("scroll", remember, { passive: true })
    el.addEventListener("pointerdown", stopRestoring, { passive: true })
    el.addEventListener("wheel", stopRestoring, { passive: true })
    el.addEventListener("keydown", stopRestoring)
    return () => {
      stopRestoring()
      el.removeEventListener("scroll", remember)
      el.removeEventListener("pointerdown", stopRestoring)
      el.removeEventListener("wheel", stopRestoring)
      el.removeEventListener("keydown", stopRestoring)
    }
  }, [ref, key, pathname, navigationType])
}
