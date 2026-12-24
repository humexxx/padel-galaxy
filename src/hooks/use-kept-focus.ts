import * as React from "react"

const POPUP = ":is([role=dialog], [role=alertdialog], [role=menu], [role=listbox])"

/**
 * When what had the focus goes away (a class that moves to the other list, the
 * chip of a filter), the page's content takes it. Left on the body, the
 * keyboard and the screen reader would start again from the top of the app.
 */
export function useKeptFocus() {
  React.useEffect(() => {
    let last: Element | null = null
    let timer = 0

    const isLost = () =>
      last !== null &&
      !last.isConnected &&
      (document.activeElement === null || document.activeElement === document.body)

    function onFocusIn(e: FocusEvent) {
      last = e.target instanceof Element ? e.target : null
    }
    const observer = new MutationObserver(() => {
      if (!isLost()) return
      window.clearTimeout(timer)
      // A dialog gives the focus back itself, a moment after it is gone.
      timer = window.setTimeout(() => {
        if (!isLost() || document.querySelector(POPUP)) return
        document.getElementById("contenido")?.focus({ preventScroll: true })
      })
    })

    document.addEventListener("focusin", onFocusIn)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("focusin", onFocusIn)
      observer.disconnect()
    }
  }, [])
}
