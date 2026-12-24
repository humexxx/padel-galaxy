import * as React from "react"

/**
 * Whether the page's search is being used: its field has the focus, or
 * something in `panelRef` does, which is what it opened.
 */
export function useSearchFocus(panelRef: React.RefObject<HTMLElement | null>): boolean {
  const [focused, setFocused] = React.useState(false)

  React.useEffect(() => {
    const isPart = (target: EventTarget | null) =>
      target instanceof Element &&
      (target.matches("search input") || Boolean(panelRef.current?.contains(target)))
    function onFocusIn(e: FocusEvent) {
      setFocused(isPart(e.target))
    }
    function onFocusOut(e: FocusEvent) {
      if (!isPart(e.relatedTarget)) setFocused(false)
    }
    document.addEventListener("focusin", onFocusIn)
    document.addEventListener("focusout", onFocusOut)
    return () => {
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("focusout", onFocusOut)
    }
  }, [panelRef])

  return focused
}
