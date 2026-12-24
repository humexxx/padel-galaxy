import * as React from "react"
import { createPortal } from "react-dom"

import { cn } from "@/lib/utils"

/**
 * Keeps a row in sight once the page has scrolled past it, by showing it
 * again at the top edge of the content. The copy lives outside the part that
 * scrolls, like the app bar above it, so it can't drift away with it.
 */
export function PinnedRow({
  covered,
  children,
}: {
  /** Something is over the page, and the copy is behind it too. */
  covered?: boolean
  children: React.ReactNode
}) {
  const rowRef = React.useRef<HTMLDivElement>(null)
  const copyRef = React.useRef<HTMLDivElement>(null)
  const [frame, setFrame] = React.useState<HTMLElement | null>(null)
  const [pinned, setPinned] = React.useState(false)

  React.useEffect(() => {
    const row = rowRef.current
    const scroller = row?.closest("main")
    if (!row || !scroller) return
    setFrame(scroller.parentElement)
    function update() {
      setPinned(row!.getBoundingClientRect().top < scroller!.getBoundingClientRect().top)
    }
    update()
    scroller.addEventListener("scroll", update, { passive: true })
    return () => scroller.removeEventListener("scroll", update)
  }, [])

  // Whoever got here with the keyboard stays on the same button.
  React.useLayoutEffect(() => {
    const [from, to] = pinned ? [rowRef, copyRef] : [copyRef, rowRef]
    const focused = document.activeElement
    if (!focused || !from.current?.contains(focused)) return
    const index = [...from.current.querySelectorAll("button")].findIndex((b) => b === focused)
    to.current?.querySelectorAll("button")[index]?.focus({ preventScroll: true })
  }, [pinned])

  return (
    <>
      <div ref={rowRef} inert={pinned}>
        {children}
      </div>
      {frame &&
        createPortal(
          <div
            ref={copyRef}
            inert={covered}
            className={cn(
              "absolute inset-x-0 top-0 z-10 bg-surface-container",
              !pinned && "invisible",
            )}
          >
            {children}
          </div>,
          frame,
        )}
    </>
  )
}
