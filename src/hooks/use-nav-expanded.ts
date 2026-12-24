import * as React from "react"

const KEY = "pg.nav-expanded"

function readExpanded(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "false"
  } catch {
    return true
  }
}

/** Whether the side navigation is open on a screen with room for it. A choice
 *  of this device, like the size of a window. */
export function useNavExpanded() {
  const [expanded, setExpanded] = React.useState(readExpanded)
  function toggle() {
    const next = !expanded
    setExpanded(next)
    try {
      window.localStorage.setItem(KEY, String(next))
    } catch {
      // Blocked storage: it lasts until the page is reloaded.
    }
  }
  return [expanded, toggle] as const
}
