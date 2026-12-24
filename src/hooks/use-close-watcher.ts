import * as React from "react"

/** On a desktop, a CloseWatcher takes Escape as well, which dialogs and menus
 *  already handle: it would close two layers at once. */
export const isAndroid = /android/i.test(navigator.userAgent)

type CloseWatcher = { onclose: (() => void) | null; destroy: () => void }

/**
 * Lets Android's back gesture close what is open on top of the page (a
 * sheet, the score pad) instead of leaving the page. Only Chromium has the
 * API; elsewhere this does nothing.
 */
export function useCloseWatcher(active: boolean, onClose: () => void) {
  const latest = React.useRef(onClose)
  React.useEffect(() => {
    latest.current = onClose
  })

  React.useEffect(() => {
    const Watcher = (window as { CloseWatcher?: new () => CloseWatcher }).CloseWatcher
    if (!active || !Watcher) return
    const watcher = new Watcher()
    watcher.onclose = () => latest.current()
    return () => watcher.destroy()
  }, [active])
}
