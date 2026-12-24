import * as React from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

const HOVER_DELAY_MS = 500

function tooltipText(el: Element): string {
  return el.getAttribute("data-tooltip") || el.getAttribute("aria-label") || ""
}

function tooltipTarget(e: Event): Element | null {
  const el = (e.target as Element | null)?.closest?.("[data-tooltip]") ?? null
  // Once it has opened its menu, the menu speaks for it.
  return el && tooltipText(el) && !el.matches("[aria-haspopup][aria-expanded=true]") ? el : null
}

/**
 * The names of the buttons that are only an icon, for a mouse or the keyboard:
 * whatever has `data-tooltip` shows it, or its `aria-label` when it's empty.
 *
 * One for the whole app, listening from the document: a long list has an icon
 * button in every row, and each would need a tooltip of its own.
 */
export function TooltipLayer() {
  const [anchor, setAnchor] = React.useState<Element | null>(null)
  const [text, setText] = React.useState("")

  React.useEffect(() => {
    let timer: number | undefined
    let hovered: Element | null = null

    function show(el: Element) {
      setAnchor(el)
      setText(tooltipText(el))
    }
    function hide() {
      window.clearTimeout(timer)
      setAnchor(null)
    }
    function onPointerOver(e: PointerEvent) {
      const el = e.pointerType === "mouse" ? tooltipTarget(e) : null
      if (el === hovered) return
      hovered = el
      hide()
      if (el) {
        timer = window.setTimeout(() => {
          if (el.isConnected) show(el)
        }, HOVER_DELAY_MS)
      }
    }
    function onPointerLeave() {
      hovered = null
      hide()
    }
    function onFocusIn(e: FocusEvent) {
      const el = tooltipTarget(e)
      if (el?.matches(":focus-visible") && window.matchMedia("(hover: hover)").matches) show(el)
      else hide()
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab" && e.key !== "Shift") hide()
    }

    document.addEventListener("pointerover", onPointerOver)
    document.documentElement.addEventListener("pointerleave", onPointerLeave)
    document.addEventListener("pointerdown", hide, true)
    document.addEventListener("wheel", hide, { capture: true, passive: true })
    document.addEventListener("focusin", onFocusIn)
    document.addEventListener("focusout", hide)
    document.addEventListener("keydown", onKeyDown, true)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("pointerover", onPointerOver)
      document.documentElement.removeEventListener("pointerleave", onPointerLeave)
      document.removeEventListener("pointerdown", hide, true)
      document.removeEventListener("wheel", hide, true)
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("focusout", hide)
      document.removeEventListener("keydown", onKeyDown, true)
    }
  }, [])

  return (
    <TooltipPrimitive.Root open={anchor !== null} onOpenChange={(open) => !open && setAnchor(null)}>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner
          anchor={anchor}
          side={anchor?.closest("nav") ? "right" : "bottom"}
          sideOffset={4}
          collisionPadding={8}
          className="pointer-events-none z-60 data-anchor-hidden:hidden"
        >
          <TooltipPrimitive.Popup
            aria-hidden
            data-slot="tooltip"
            className="flex min-h-6 max-w-60 items-center rounded-[4px] bg-inverse-surface px-2 py-1 text-xs leading-4 text-inverse-foreground transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0"
          >
            {text}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
