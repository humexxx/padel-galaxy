import * as React from "react"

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
