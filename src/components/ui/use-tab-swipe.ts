import * as React from "react"

type Options<T extends string> = {
  value: T
  /** In the order the tabs are shown. */
  values: readonly T[]
  onChange: (value: T) => void
}

const SWIPE_PX = 56
/** Where a finger's direction is clear enough to tell a swipe from a scroll. */
const DECIDE_PX = 10
/** The system's own back gesture starts here. */
const EDGE_PX = 24

const FIELD = "input, textarea, select, [contenteditable=true], [role=slider]"

/** Something between the finger and the panels that moves sideways itself:
 *  a strip of chips, a chart one drags along, a field. */
function hasOwnGesture(target: Element, panels: Element): boolean {
  if (target.closest(FIELD)) return true
  for (let el: Element | null = target; el && el !== panels; el = el.parentElement) {
    const { overflowX, touchAction } = getComputedStyle(el)
    if (touchAction === "pan-y" || touchAction === "none") return true
    const scrolls = overflowX === "auto" || overflowX === "scroll"
    if (scrolls && el.scrollWidth > el.clientWidth) return true
  }
  return false
}

/** Handlers for the element that holds the panels: a horizontal swipe on a
 *  phone goes to the tab next to the current one. */
export function useTabSwipe<T extends string>({
  value,
  values,
  onChange,
}: Options<T>): React.HTMLAttributes<HTMLElement> {
  const swipe = React.useRef<{ x: number; y: number; sideways: boolean } | null>(null)

  return {
    onTouchStart(e) {
      swipe.current = null
      const target = e.target as Element
      // React also brings here the touches on a sheet the panels opened.
      if (e.touches.length !== 1 || !e.currentTarget.contains(target)) return
      const { clientX: x, clientY: y } = e.touches[0]
      if (x < EDGE_PX || x > window.innerWidth - EDGE_PX) return
      if (hasOwnGesture(target, e.currentTarget)) return
      swipe.current = { x, y, sideways: false }
    },
    onTouchMove(e) {
      const start = swipe.current
      if (!start || start.sideways) return
      if (e.touches.length !== 1) {
        swipe.current = null
        return
      }
      const dx = Math.abs(e.touches[0].clientX - start.x)
      const dy = Math.abs(e.touches[0].clientY - start.y)
      if (Math.max(dx, dy) < DECIDE_PX) return
      if (dx > dy) start.sideways = true
      else swipe.current = null
    },
    onTouchEnd(e) {
      const start = swipe.current
      swipe.current = null
      if (!start?.sideways || e.touches.length > 0) return
      const dx = e.changedTouches[0].clientX - start.x
      const dy = e.changedTouches[0].clientY - start.y
      if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return
      const next = values[values.indexOf(value) + (dx < 0 ? 1 : -1)]
      if (next !== undefined) onChange(next)
    },
    onTouchCancel() {
      swipe.current = null
    },
  }
}
